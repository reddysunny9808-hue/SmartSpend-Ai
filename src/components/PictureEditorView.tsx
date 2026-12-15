import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Crosshair,
  Download,
  Info,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Undo2,
  Upload,
} from "lucide-react";

interface RegionEdit {
  id: string;
  x: number;
  y: number;
  radius: number;
  action: "tint" | "brighten" | "darken" | "blur" | "grayscale" | "spotlight" | "label";
  color?: string;
  intensity?: number;
  labelText?: string;
  summary: string;
}

interface TranscriptItem {
  id: string;
  speaker: "you" | "assistant" | "system";
  text: string;
}

const SAMPLE_PICTURES = [
  {
    id: "cafe",
    label: "Cafe Table & Receipt",
    url: "/src/assets/images/sample_cafe_table_1797266214697.jpg",
  },
  {
    id: "desk",
    label: "Study Desk Workspace",
    url: "/src/assets/images/sample_desk_workspace_1797266213228.jpg",
  },
];

function float32ToPcm16Base64(input: Float32Array): string {
  const buffer = new ArrayBuffer(input.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < input.length; i++) {
    const sample = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const count = Math.floor(bytes.byteLength / 2);
  const output = new Float32Array(new ArrayBuffer(count * 4));
  for (let i = 0; i < count; i++) {
    output[i] = view.getInt16(i * 2, true) / 32768;
  }
  return output;
}

interface PictureEditorViewProps {
  serverLiveAvailable: boolean | null;
}

export function PictureEditorView({ serverLiveAvailable }: PictureEditorViewProps) {
  const [imageUrl, setImageUrl] = useState<string>(SAMPLE_PICTURES[0].url);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [pointer, setPointer] = useState<{ x: number; y: number }>({ x: 0.45, y: 0.72 });
  const [radius, setRadius] = useState<number>(0.14);
  const [edits, setEdits] = useState<RegionEdit[]>([]);
  const [labelInput, setLabelInput] = useState("Check receipt total");
  const [tintColor, setTintColor] = useState("#0d9488");

  const [liveStatus, setLiveStatus] = useState<"idle" | "connecting" | "connected" | "error">(
    "idle"
  );
  const [liveError, setLiveError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [textCommand, setTextCommand] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const pointerRef = useRef(pointer);
  const radiusRef = useRef(radius);

  useEffect(() => {
    pointerRef.current = pointer;
  }, [pointer]);

  useEffect(() => {
    radiusRef.current = radius;
  }, [radius]);

  const drawCanvas = useCallback(
    (includeCrosshair: boolean) => {
      const canvas = canvasRef.current;
      const img = imgRef.current;
      if (!canvas || !img || !img.complete || img.naturalWidth === 0) return;

      const maxWidth = 860;
      const scale = Math.min(1, maxWidth / img.naturalWidth);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      for (const edit of edits) {
        const cx = edit.x * w;
        const cy = edit.y * h;
        const r = edit.radius * Math.min(w, h);
        const strength = Math.max(0.15, Math.min(1, edit.intensity ?? 0.65));

        if (edit.action === "spotlight") {
          ctx.save();
          ctx.fillStyle = `rgba(11, 22, 48, ${0.58 * strength})`;
          ctx.beginPath();
          ctx.rect(0, 0, w, h);
          ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
          ctx.fill("evenodd");
          ctx.restore();
          continue;
        }

        if (edit.action === "label") {
          const text = (edit.labelText || "Note").slice(0, 36);
          ctx.save();
          ctx.font = "600 15px 'Public Sans', sans-serif";
          const metrics = ctx.measureText(text);
          const padX = 10;
          const boxW = metrics.width + padX * 2;
          const boxH = 28;
          const bx = Math.max(8, Math.min(w - boxW - 8, cx - boxW / 2));
          const by = Math.max(8, Math.min(h - boxH - 8, cy - boxH / 2));
          ctx.fillStyle = edit.color || "#0d9488";
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, boxH, 6);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.textBaseline = "middle";
          ctx.fillText(text, bx + padX, by + boxH / 2);
          ctx.restore();
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();

        if (edit.action === "blur") {
          ctx.filter = `blur(${Math.round(8 + strength * 14)}px)`;
          ctx.drawImage(canvas, 0, 0);
          ctx.filter = "none";
        } else if (edit.action === "grayscale") {
          ctx.filter = `grayscale(${Math.round(strength * 100)}%)`;
          ctx.drawImage(canvas, 0, 0);
          ctx.filter = "none";
        } else if (edit.action === "brighten") {
          ctx.fillStyle = `rgba(255, 255, 255, ${0.4 * strength})`;
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        } else if (edit.action === "darken") {
          ctx.fillStyle = `rgba(11, 22, 48, ${0.5 * strength})`;
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        } else if (edit.action === "tint") {
          ctx.globalCompositeOperation = "multiply";
          ctx.globalAlpha = 0.55 * strength;
          ctx.fillStyle = edit.color || "#0d9488";
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        }

        ctx.restore();
      }

      if (includeCrosshair) {
        const px = pointer.x * w;
        const py = pointer.y * h;
        const pr = radius * Math.min(w, h);

        ctx.save();
        ctx.strokeStyle = "#0d9488";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(13, 148, 136, 0.14)";
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px - 10, py);
        ctx.lineTo(px + 10, py);
        ctx.moveTo(px, py - 10);
        ctx.lineTo(px, py + 10);
        ctx.stroke();

        ctx.strokeStyle = "#0d9488";
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.moveTo(px - 10, py);
        ctx.lineTo(px + 10, py);
        ctx.moveTo(px, py - 10);
        ctx.lineTo(px, py + 10);
        ctx.stroke();
        ctx.restore();
      }
    },
    [edits, pointer, radius]
  );

  useEffect(() => {
    setImageLoadError(false);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      drawCanvas(true);
    };
    img.onerror = () => {
      setImageLoadError(true);
    };
    img.src = imageUrl;
  }, [imageUrl, drawCanvas]);

  useEffect(() => {
    drawCanvas(true);
  }, [drawCanvas]);

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    }
  }, []);

  const playPcm24kChunk = useCallback((base64: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const samples = pcm16Base64ToFloat32(base64);
    const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
    audioBuffer.copyToChannel(samples, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;
    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const stopLiveSession = useCallback(() => {
    if (frameIntervalRef.current !== null) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    if (micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) {
        track.stop();
      }
      micStreamRef.current = null;
    }

    stopPlaybackQueue();

    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close();
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      void outputAudioCtxRef.current.close();
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setLiveStatus("idle");
  }, [stopPlaybackQueue]);

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, [stopLiveSession]);

  const applyEditAtPointer = useCallback(
    (
      action: RegionEdit["action"] | "reset",
      options?: { color?: string; intensity?: number; labelText?: string; summary?: string }
    ) => {
      if (action === "reset") {
        setEdits([]);
        setTranscripts((prev) => [
          ...prev,
          { id: `sys-${Date.now()}`, speaker: "system", text: "Cleared all edits on picture." },
        ]);
        return;
      }
      const p = pointerRef.current;
      const r = radiusRef.current;
      const edit: RegionEdit = {
        id: `edit-${Date.now()}`,
        x: p.x,
        y: p.y,
        radius: r,
        action,
        color: options?.color,
        intensity: options?.intensity ?? 0.65,
        labelText: options?.labelText,
        summary:
          options?.summary ??
          `Applied ${action} at (${Math.round(p.x * 100)}%, ${Math.round(p.y * 100)}%).`,
      };
      setEdits((prev) => [...prev, edit]);
      setTranscripts((prev) => [
        ...prev,
        { id: `sys-${Date.now() + 1}`, speaker: "system", text: edit.summary },
      ]);
    },
    []
  );

  const sendCurrentFrame = useCallback(() => {
    const ws = wsRef.current;
    const canvas = canvasRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !canvas || canvas.width === 0) return;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    const base64 = dataUrl.split(",")[1];
    if (base64) {
      ws.send(JSON.stringify({ type: "video", data: base64 }));
    }
  }, []);

  const startLiveSession = async () => {
    setLiveError(null);
    setLiveStatus("connecting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          const activeWs = wsRef.current;
          if (!activeWs || activeWs.readyState !== WebSocket.OPEN) return;
          const pcmBase64 = float32ToPcm16Base64(event.inputBuffer.getChannelData(0));
          activeWs.send(JSON.stringify({ type: "audio", data: pcmBase64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);

        sendCurrentFrame();
        frameIntervalRef.current = window.setInterval(() => {
          sendCurrentFrame();
        }, 1000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
            args?: {
              action?: string;
              color?: string;
              intensity?: number;
              labelText?: string;
              summary?: string;
            };
          };

          if (msg.type === "ready") {
            setLiveStatus("connected");
            setTranscripts((prev) => [
              ...prev,
              {
                id: `sys-${Date.now()}`,
                speaker: "system",
                text: "Live voice connected. Click anywhere on the picture and say how to change that area.",
              },
            ]);
          } else if (msg.type === "audio" && msg.data) {
            playPcm24kChunk(msg.data);
          } else if (msg.type === "interrupted") {
            stopPlaybackQueue();
          } else if (msg.type === "inputTranscript" && msg.text) {
            setTranscripts((prev) => [
              ...prev,
              { id: `in-${Date.now()}`, speaker: "you", text: msg.text! },
            ]);
          } else if (msg.type === "outputTranscript" && msg.text) {
            setTranscripts((prev) => [
              ...prev,
              { id: `out-${Date.now()}`, speaker: "assistant", text: msg.text! },
            ]);
          } else if (msg.type === "tool_edit" && msg.args) {
            const validActions = [
              "tint",
              "brighten",
              "darken",
              "blur",
              "grayscale",
              "spotlight",
              "label",
              "reset",
            ];
            const action = validActions.includes(msg.args.action ?? "")
              ? (msg.args.action as RegionEdit["action"] | "reset")
              : "tint";
            applyEditAtPointer(action, {
              color: msg.args.color,
              intensity: msg.args.intensity,
              labelText: msg.args.labelText,
              summary: msg.args.summary,
            });
          } else if (msg.type === "error") {
            setLiveError(msg.message || "Live API session error.");
            setLiveStatus("error");
            stopLiveSession();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setLiveError(
          "Could not open the Live API voice connection. Make sure GEMINI_API_KEY is configured on the server."
        );
        setLiveStatus("error");
        stopLiveSession();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          stopLiveSession();
        }
      };
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone access was denied. Allow microphone permissions in your browser, or use the manual regional edit controls below."
          : "Unable to start microphone capture. You can still point and apply regional edits directly below.";
      setLiveError(msg);
      setLiveStatus("error");
      stopLiveSession();
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
    setPointer({ x, y });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setEdits([]);
    setImageUrl(objectUrl);
  };

  const handleDownload = () => {
    drawCanvas(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const link = document.createElement("a");
      link.download = `smartspend-edited-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }
    drawCanvas(true);
  };

  const handleSendTextInstruction = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = textCommand.trim();
    if (!cmd) return;
    setTextCommand("");
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      sendCurrentFrame();
      wsRef.current.send(
        JSON.stringify({
          type: "text",
          text: `At the pointed region (${Math.round(pointer.x * 100)}%, ${Math.round(
            pointer.y * 100
          )}%): ${cmd}`,
        })
      );
      setTranscripts((prev) => [...prev, { id: `txt-${Date.now()}`, speaker: "you", text: cmd }]);
    } else {
      const lower = cmd.toLowerCase();
      if (lower.includes("blur") || lower.includes("redact") || lower.includes("hide")) {
        applyEditAtPointer("blur", {
          intensity: 0.85,
          summary: `Blurred pointed region ("${cmd}").`,
        });
      } else if (lower.includes("bright") || lower.includes("light")) {
        applyEditAtPointer("brighten", {
          intensity: 0.7,
          summary: `Brightened pointed region ("${cmd}").`,
        });
      } else if (lower.includes("dark") || lower.includes("dim")) {
        applyEditAtPointer("darken", {
          intensity: 0.7,
          summary: `Darkened pointed region ("${cmd}").`,
        });
      } else if (lower.includes("gray") || lower.includes("black and white")) {
        applyEditAtPointer("grayscale", {
          intensity: 1,
          summary: `Desaturated pointed region ("${cmd}").`,
        });
      } else if (lower.includes("spotlight") || lower.includes("focus")) {
        applyEditAtPointer("spotlight", {
          intensity: 0.85,
          summary: `Spotlighted pointed region ("${cmd}").`,
        });
      } else if (lower.includes("reset") || lower.includes("clear")) {
        applyEditAtPointer("reset");
      } else if (lower.includes("label")) {
        const labelText = cmd.replace(/label/i, "").trim() || labelInput;
        applyEditAtPointer("label", {
          color: tintColor,
          labelText,
          summary: `Added label "${labelText}" at pointed coordinate.`,
        });
      } else {
        applyEditAtPointer("tint", {
          color: tintColor,
          intensity: 0.7,
          summary: `Applied color tint at pointed area ("${cmd}").`,
        });
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel flex items-start gap-3 rounded-[22px] px-5 py-4 text-xs text-slate-600 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-bold text-slate-950 dark:text-white">
            Point &amp; speak picture editor:
          </strong>{" "}
          Click anywhere on a receipt or picture to target a region, then use{" "}
          <strong className="font-semibold text-slate-800 dark:text-slate-200">
            Gemini Live API voice
          </strong>{" "}
          (or the instant on-device canvas tools) to blur/redact details, spotlight, tint, adjust
          lighting, or add callout labels.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-[24px] p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              {SAMPLE_PICTURES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setEdits([]);
                    setImageUrl(sample.url);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                    imageUrl === sample.url
                      ? "bg-[#4F46E5] text-white shadow-sm"
                      : "glass-row text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {sample.label}
                </button>
              ))}
              <label className="glass-row inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                <Upload className="h-3.5 w-3.5" />
                Upload photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEdits((prev) => prev.slice(0, -1))}
                disabled={edits.length === 0}
                className="glass-row inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-45 dark:text-slate-200 whitespace-nowrap"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => setEdits([])}
                disabled={edits.length === 0}
                className="glass-row inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-45 dark:text-slate-200 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:brightness-110 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Save PNG
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-hidden rounded-2xl border border-white/60 bg-slate-100/80 dark:border-white/10 dark:bg-slate-950/70">
            {imageLoadError ? (
              <div className="flex h-80 flex-col items-center justify-center p-6 text-center text-sm text-slate-600 dark:text-slate-400">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Could not load this image
                </p>
                <p className="mt-1 text-xs">
                  Choose one of the sample photos above or upload a local PNG/JPG image.
                </p>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                aria-label="Interactive picture canvas. Click anywhere to point at a region to edit."
                className="block max-h-[480px] w-full cursor-crosshair object-contain"
              />
            )}
          </div>

          <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <Crosshair className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span>
                Target point:{" "}
                <strong className="font-mono tabular-nums text-slate-950 dark:text-white">
                  {Math.round(pointer.x * 100)}%, {Math.round(pointer.y * 100)}%
                </strong>{" "}
                · Click anywhere on the photo to move target
              </span>
            </div>

            <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400">
              <label htmlFor="region-radius" className="whitespace-nowrap">
                Region size
              </label>
              <input
                id="region-radius"
                type="range"
                min="0.06"
                max="0.32"
                step="0.01"
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="w-28 accent-indigo-600"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-4">
          <div className="glass-panel rounded-[24px] p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
                  Gemini Live Voice
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Speak naturally to edit the pointed area
                </p>
              </div>
              {liveStatus === "connected" ? (
                <button
                  type="button"
                  onClick={stopLiveSession}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                >
                  <MicOff className="h-3.5 w-3.5" />
                  Stop Live
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startLiveSession()}
                  disabled={liveStatus === "connecting"}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
                >
                  <Mic className="h-3.5 w-3.5" />
                  {liveStatus === "connecting" ? "Connecting..." : "Start Live voice"}
                </button>
              )}
            </div>

            {serverLiveAvailable === false && (
              <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
                Server GEMINI_API_KEY is not configured. Add it in Settings &gt; Secrets for live
                voice, or use the direct regional controls below.
              </p>
            )}

            {liveError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-300 bg-rose-50/90 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{liveError}</span>
              </div>
            )}

            <form onSubmit={handleSendTextInstruction} className="mt-4 flex items-center gap-2">
              <input
                type="text"
                value={textCommand}
                onChange={(e) => setTextCommand(e.target.value)}
                placeholder="e.g. 'Blur this receipt' or 'Spotlight here'"
                aria-label="Describe how to edit the pointed area"
                className="glass-input flex-1 rounded-full px-3.5 py-2 text-xs text-slate-950 outline-none dark:text-white"
              />
              <button
                type="submit"
                disabled={!textCommand.trim()}
                aria-label="Apply instruction"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-white hover:bg-indigo-700 disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>

            <div className="glass-row mt-3 max-h-40 space-y-2 overflow-y-auto rounded-2xl p-3 text-xs">
              {transcripts.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">
                  Start Live voice and try saying: &ldquo;Blur the area I&apos;m pointing at&rdquo;,
                  &ldquo;Spotlight this spot&rdquo;, or &ldquo;Label this ₹420 receipt&rdquo;.
                </p>
              ) : (
                transcripts.slice(-8).map((item) => (
                  <div key={item.id} className="leading-relaxed">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {item.speaker === "you"
                        ? "You: "
                        : item.speaker === "assistant"
                        ? "Live AI: "
                        : "Canvas: "}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">{item.text}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="glass-panel rounded-[24px] p-5">
            <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white">
              Instant Regional Tools
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Applies directly to your selected crosshair area
            </p>

            <div className="mt-3.5 grid grid-cols-2 gap-2">
              {(
                [
                  { label: "Blur / Redact", action: "blur", intensity: 0.9, summary: "Blurred / redacted pointed area." },
                  { label: "Spotlight", action: "spotlight", intensity: 0.85, summary: "Spotlighted pointed area." },
                  { label: "Brighten", action: "brighten", intensity: 0.7, summary: "Brightened pointed area." },
                  { label: "Darken", action: "darken", intensity: 0.7, summary: "Darkened pointed area." },
                  { label: "Grayscale", action: "grayscale", intensity: 1, summary: "Converted pointed area to grayscale." },
                ] as const
              ).map((tool) => (
                <button
                  key={tool.action}
                  type="button"
                  onClick={() =>
                    applyEditAtPointer(tool.action, {
                      intensity: tool.intensity,
                      summary: tool.summary,
                    })
                  }
                  className="glass-row rounded-2xl px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:text-indigo-700 dark:text-slate-200"
                >
                  {tool.label}
                </button>
              ))}
              <div className="glass-row flex items-center gap-1.5 rounded-2xl px-2.5 py-1">
                <input
                  type="color"
                  value={tintColor}
                  onChange={(e) => setTintColor(e.target.value)}
                  aria-label="Tint color"
                  className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent"
                />
                <button
                  type="button"
                  onClick={() =>
                    applyEditAtPointer("tint", {
                      color: tintColor,
                      intensity: 0.7,
                      summary: `Applied ${tintColor} tint at pointed area.`,
                    })
                  }
                  className="flex-1 text-left text-xs font-semibold text-slate-700 hover:text-indigo-700 dark:text-slate-200"
                >
                  Apply tint
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
              <input
                type="text"
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                maxLength={36}
                placeholder="Callout label..."
                aria-label="Callout label text"
                className="glass-input flex-1 rounded-full px-3 py-1.5 text-xs text-slate-950 outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() =>
                  applyEditAtPointer("label", {
                    color: tintColor,
                    labelText: labelInput.trim() || "Note",
                    summary: `Placed label "${labelInput.trim() || "Note"}" at pointed area.`,
                  })
                }
                className="glass-row rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                Add label
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
