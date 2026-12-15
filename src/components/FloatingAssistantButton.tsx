import React, { useState } from "react";
import { ArrowUpRight, Send, Sparkles, X } from "lucide-react";
import type {
  AssistantMessage,
  BudgetConfig,
  ForecastResult,
  MonthlySummary,
  SavingsSuggestion,
  SpendingInsight,
  Transaction,
} from "../types/finance";
import { generateLocalAssistantReply } from "../lib/assistantEngine";

interface FloatingAssistantButtonProps {
  transactions: Transaction[];
  budgets: BudgetConfig;
  summary: MonthlySummary;
  forecast: ForecastResult;
  insights: SpendingInsight[];
  suggestions: SavingsSuggestion[];
  messages: AssistantMessage[];
  onMessagesChange: (next: AssistantMessage[]) => void;
  onExpandFullAssistant: () => void;
}

const QUICK_CHIPS = [
  "Will I stay within my monthly budget?",
  "How much can I safely spend per day?",
  "What is my expense forecast?",
];

export function FloatingAssistantButton({
  transactions,
  budgets,
  summary,
  forecast,
  insights,
  suggestions,
  messages,
  onMessagesChange,
  onExpandFullAssistant,
}: FloatingAssistantButtonProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");

  const sendQuick = (raw?: string) => {
    const q = (raw ?? input).trim();
    if (!q) return;
    if (!raw) setInput("");

    const userMsg: AssistantMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      text: q,
      timestamp: new Date().toISOString(),
    };
    const replyText = generateLocalAssistantReply(
      q,
      transactions,
      budgets,
      summary,
      forecast,
      insights,
      suggestions
    );
    const botMsg: AssistantMessage = {
      id: `msg-a-${Date.now() + 1}`,
      role: "assistant",
      text: replyText,
      timestamp: new Date().toISOString(),
      source: "local",
    };
    onMessagesChange([...messages, userMsg, botMsg]);
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-40">
      {open && (
        <div
          role="dialog"
          aria-label="Quick AI financial assistant"
          className="glass-panel mb-3 flex h-[430px] w-[340px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-[26px] shadow-2xl"
        >
          <div className="holo-dark-prism flex items-center justify-between gap-2 rounded-none px-4 py-3.5 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              <div>
                <p className="font-display text-sm font-bold leading-tight">SmartSpend Copilot</p>
                <p className="text-[11px] text-slate-300">Private local ledger Q&amp;A</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onExpandFullAssistant();
                }}
                title="Open full AI Assistant"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <ArrowUpRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close quick assistant"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.length === 0 ? (
              <div className="space-y-2.5">
                <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                  Ask anything about your INR spending, remaining budget, or upcoming forecast:
                </p>
                <div className="space-y-2">
                  {QUICK_CHIPS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuick(prompt)}
                      className="glass-row block w-full rounded-2xl px-3.5 py-2.5 text-left font-semibold text-slate-700 transition-colors hover:text-indigo-700 dark:text-slate-200 dark:hover:text-white"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.slice(-6).map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-sm"
                        : "glass-row text-slate-800 dark:text-slate-100"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuick();
            }}
            className="flex items-center gap-2 border-t border-slate-200/70 bg-white/40 p-3 dark:border-white/10 dark:bg-white/5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your budget..."
              aria-label="Quick question for AI assistant"
              className="glass-input flex-1 rounded-full px-3.5 py-2 text-xs text-slate-950 outline-none dark:text-white"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send quick question"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-sm hover:brightness-110 disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close AI Assistant" : "Open AI Assistant"}
        className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] via-[#6366F1] to-[#06B6D4] px-4.5 text-xs font-bold text-white shadow-lg shadow-indigo-500/35 ring-1 ring-white/30 transition-transform duration-150 hover:scale-[1.03] whitespace-nowrap"
      >
        <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
        <span className="hidden sm:inline">AI Assistant</span>
      </button>
    </div>
  );
}
