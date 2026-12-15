import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer } from "ws";
import type { WebSocket } from "ws";
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function hasValidApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "MY_GEMINI_API_KEY");
}

function createClients() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return { ai: null, liveAi: null };
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  const liveAi = new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  return { ai, liveAi };
}

const { ai, liveAi } = createClients();

const applyRegionEditTool: FunctionDeclaration = {
  name: "applyRegionEdit",
  description:
    "Applies a visual adjustment to the exact region the user is pointing at on the image canvas.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description:
          "The visual adjustment to apply: 'tint', 'brighten', 'darken', 'blur', 'grayscale', 'spotlight', 'label', or 'reset'.",
      },
      color: {
        type: Type.STRING,
        description:
          "Optional hex color string (e.g., '#0f766e', '#dc2626', '#2563eb', '#d97706') used when action is 'tint' or 'label'.",
      },
      intensity: {
        type: Type.NUMBER,
        description: "Strength of the effect from 0.1 to 1.0.",
      },
      labelText: {
        type: Type.STRING,
        description:
          "Short annotation text to place at the pointed coordinate when action is 'label'.",
      },
      summary: {
        type: Type.STRING,
        description: "One-sentence plain-English confirmation of what changed.",
      },
    },
    required: ["action", "summary"],
  },
};

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      code: "API_KEY_ERROR",
      message:
        "The configured Gemini API key was rejected. Check your key in Settings > Secrets, or switch to the Local-Only Assistant.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      code: "RATE_LIMIT",
      message:
        "Gemini API quota or rate limit was reached. Please wait a moment or use the Local-Only Assistant.",
    };
  }
  return {
    status: 500,
    code: "UPSTREAM_ERROR",
    message: "Unable to reach Gemini right now. You can continue using the Local-Only Assistant.",
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: hasValidApiKey(),
      liveAvailable: hasValidApiKey(),
      nanoBananaEnabled: false,
    });
  });

  app.post("/api/assistant", async (req, res) => {
    try {
      const { question, history, financialContext } = req.body ?? {};

      if (typeof question !== "string" || !question.trim()) {
        res.status(400).json({ error: "Please enter a question.", code: "INVALID_INPUT" });
        return;
      }

      if (question.length > 1200) {
        res.status(400).json({
          error: "Question is too long. Please keep it under 1,200 characters.",
          code: "INVALID_INPUT",
        });
        return;
      }

      if (!ai || !hasValidApiKey()) {
        res.status(503).json({
          error:
            "GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets to enable Gemini mode, or use the Local-Only Assistant.",
          code: "KEY_NOT_CONFIGURED",
        });
        return;
      }

      const safeHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .filter(
              (m): m is { role: string; text: string } =>
                typeof m?.role === "string" && typeof m?.text === "string"
            )
            .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text.slice(0, 500)}`)
            .join("\n")
        : "";

      const systemInstruction = [
        "You are SmartSpend AI's personal budgeting and educational financial assistant.",
        "STRICT RULES:",
        "1. Base every numeric answer ONLY on the provided JSON financial context from the user's app. Format all monetary amounts in Indian Rupees (₹, Indian numbering format such as ₹12,500.00).",
        "2. If the user asks about something not present in the context (for example: credit scores, investments, taxes, missing categories, or months without data), explicitly state that the available app data does not support an answer rather than guessing or inventing details.",
        "3. Whenever you mention a spending forecast, explicitly note that it is an estimate based on past entries, not a guaranteed outcome.",
        "4. Be specific, calm, clear, and nonjudgmental. Avoid shame or guilt.",
        "5. Keep responses concise (under 180 words unless the user asks for a detailed breakdown) and easy for students or young professionals to scan.",
        "6. End or frame guidance strictly as budgeting and educational support—never as licensed professional financial, tax, or legal advice.",
      ].join("\n");

      const prompt = [
        "USER FINANCIAL CONTEXT (JSON):",
        JSON.stringify(financialContext ?? {}, null, 2),
        safeHistory ? `\nRECENT CONVERSATION:\n${safeHistory}` : "",
        `\nUSER QUESTION:\n${question.trim()}`,
      ].join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({
          error: "Gemini returned an empty response. Please try again.",
          code: "EMPTY_RESPONSE",
        });
        return;
      }

      res.json({
        reply,
        model: "gemini-4-hydrogen",
      });
    } catch (err) {
      console.error("[/api/assistant] error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const reqUrl = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
    if (reqUrl.pathname === "/ws/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", async (clientWs: WebSocket) => {
    if (!liveAi || !hasValidApiKey()) {
      clientWs.send(
        JSON.stringify({
          type: "error",
          code: "KEY_NOT_CONFIGURED",
          message:
            "GEMINI_API_KEY is not configured on the server. Configure it in Settings > Secrets to use Live API voice.",
        })
      );
      clientWs.close();
      return;
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closed = false;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (!closed && clientWs.readyState === 1) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      session = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Zephyr" },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: [applyRegionEditTool] }],
          systemInstruction: [
            "You are a concise, real-time visual picture editor assistant inside SmartSpend AI.",
            "The user is showing you a picture with a teal crosshair target circle marking the exact area they pointed at.",
            "Listen to what change they want on that pointed area.",
            "When the user asks to change, tint, recolor, brighten, darken, blur, redact, grayscale, spotlight, label, or reset the pointed area, call the applyRegionEdit tool immediately and confirm verbally in one short sentence.",
            "If the user asks for full generative object replacement (like adding a new photorealistic object), briefly explain that generative Nano Banana repainting requires a paid API key, and offer to highlight, tint, blur, or label that region right now instead.",
          ].join(" "),
        },
        callbacks: {
          onopen: () => {
            sendSafe({ type: "ready" });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              sendSafe({ type: "inputTranscript", text: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              sendSafe({ type: "outputTranscript", text: content.outputTranscription.text });
            }
            if (content?.interrupted) {
              sendSafe({ type: "interrupted" });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendSafe({ type: "audio", data: part.inlineData.data });
              }
            }
            if (message.toolCall?.functionCalls?.length && session) {
              for (const call of message.toolCall.functionCalls) {
                if (call.name === "applyRegionEdit") {
                  sendSafe({
                    type: "tool_edit",
                    args: call.args ?? {},
                  });
                  session.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: call.name,
                        response: {
                          ok: true,
                          applied: true,
                          summary:
                            typeof call.args?.summary === "string"
                              ? call.args.summary
                              : "Applied visual edit to the pointed region.",
                        },
                      },
                    ],
                  });
                }
              }
            }
          },
          onerror: (err: unknown) => {
            console.error("[/ws/live] Gemini Live error:", err);
            sendSafe({
              type: "error",
              code: "LIVE_ERROR",
              message: "Live voice connection encountered an error.",
            });
          },
          onclose: () => {
            sendSafe({ type: "closed" });
          },
        },
      });
    } catch (err) {
      console.error("[/ws/live] failed to connect:", err);
      const formatted = formatGeminiError(err);
      sendSafe({
        type: "error",
        code: formatted.code,
        message: formatted.message,
      });
      clientWs.close();
      return;
    }

    clientWs.on("message", (raw) => {
      if (!session || closed) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
        };
        if (msg.type === "audio" && typeof msg.data === "string") {
          session.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "video" && typeof msg.data === "string") {
          session.sendRealtimeInput({
            video: { data: msg.data, mimeType: "image/jpeg" },
          });
        } else if (msg.type === "text" && typeof msg.text === "string" && msg.text.trim()) {
          session.sendRealtimeInput({ text: msg.text.trim() });
        }
      } catch (e) {
        console.error("[/ws/live] malformed client message:", e);
      }
    });

    clientWs.on("close", () => {
      closed = true;
      try {
        session?.close();
      } catch {
        // ignore close errors
      }
    });

    clientWs.on("error", () => {
      closed = true;
      try {
        session?.close();
      } catch {
        // ignore close errors
      }
    });
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`SmartSpend AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
