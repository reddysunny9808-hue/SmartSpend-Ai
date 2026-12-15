import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Lock,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  AssistantMessage,
  BudgetConfig,
  FinancialHealthScore,
  ForecastResult,
  MonthlySummary,
  SavingsSuggestion,
  SpendingInsight,
  Transaction,
} from "../types/finance";
import { generateLocalAssistantReply } from "../lib/assistantEngine";
import { formatCurrency } from "../lib/analytics";

interface AssistantViewProps {
  transactions: Transaction[];
  budgets: BudgetConfig;
  summary: MonthlySummary;
  forecast: ForecastResult;
  healthScore: FinancialHealthScore;
  insights: SpendingInsight[];
  suggestions: SavingsSuggestion[];
  messages: AssistantMessage[];
  onMessagesChange: (next: AssistantMessage[]) => void;
  serverGeminiConfigured: boolean | null;
}

const STARTER_PROMPTS = [
  "Will I stay within my monthly budget?",
  "How much can I safely spend per day for the rest of the month?",
  "Where did I spend the most on food this month?",
  "What is my upcoming expense forecast?",
  "How can I save a bit more based on my recent habits?",
];

export function AssistantView({
  transactions,
  budgets,
  summary,
  forecast,
  healthScore,
  insights,
  suggestions,
  messages,
  onMessagesChange,
  serverGeminiConfigured,
}: AssistantViewProps) {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<"local" | "gemini">("local");
  const [loading, setLoading] = useState(false);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const buildCompactContext = () => ({
    currency: "INR (₹)",
    month: summary.monthLabel,
    daysRemaining: summary.daysRemaining,
    incomeThisMonth: summary.totalIncome,
    expensesThisMonth: summary.totalExpenses,
    netSavingsThisMonth: summary.netSavings,
    savingsRatePercent: summary.savingsRate,
    todayExpenses: summary.todayExpenses,
    budgets: {
      dailyLimit: budgets.dailyLimit,
      monthlyLimit: budgets.monthlyLimit,
      categoryLimits: budgets.categoryLimits,
      monthlyRemainingActual: summary.monthlyBudgetRemaining,
      safeDailySpendRemaining: summary.safeDailySpendRemaining,
    },
    categoryBreakdown: summary.categoryBreakdown.map((c) => ({
      category: c.label,
      amount: c.amount,
      percent: Math.round(c.percentage),
      count: c.count,
    })),
    forecast: {
      isReliable: forecast.isReliable,
      period: forecast.forecastPeriodLabel,
      dailyEstimate: forecast.dailyEstimate,
      weeklyEstimate: forecast.weeklyEstimate,
      monthlyEstimate: forecast.monthlyEstimate,
      insufficientReason: forecast.insufficientReason,
      drivers: forecast.drivers,
    },
    recentTransactions: transactions.slice(0, 20).map((t) => ({
      date: t.date,
      type: t.type,
      category: t.category,
      description: t.description,
      amount: t.amount,
      isSampleData: Boolean(t.isDemo),
    })),
    hasSampleData: summary.demoCount > 0,
  });

  const handleSend = async (rawQuestion?: string, forceLocal = false) => {
    const question = (rawQuestion ?? input).trim();
    if (!question || loading) return;

    const nowIso = new Date().toISOString();
    const userMsg: AssistantMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      text: question,
      timestamp: nowIso,
    };

    const nextMessages = [...messages, userMsg];
    onMessagesChange(nextMessages);
    if (!rawQuestion) setInput("");
    setApiNotice(null);

    const activeMode = forceLocal ? "local" : mode;

    if (activeMode === "local") {
      const replyText = generateLocalAssistantReply(
        question,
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
      onMessagesChange([...nextMessages, botMsg]);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          financialContext: buildCompactContext(),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string; code?: string };

      if (!res.ok || !data.reply) {
        const errText =
          data.error ||
          "Gemini mode is unavailable right now. Switch to Local-only mode to answer directly in your browser.";
        setApiNotice(errText);
        const errMsg: AssistantMessage = {
          id: `msg-e-${Date.now() + 1}`,
          role: "assistant",
          text: `${errText}\n\nYou can switch to Local-only mode in the left panel for instant, private on-device answers using your stored transactions.`,
          timestamp: new Date().toISOString(),
          source: "error",
        };
        onMessagesChange([...nextMessages, errMsg]);
      } else {
        const botMsg: AssistantMessage = {
          id: `msg-g-${Date.now() + 1}`,
          role: "assistant",
          text: data.reply,
          timestamp: new Date().toISOString(),
          source: "gemini",
        };
        onMessagesChange([...nextMessages, botMsg]);
      }
    } catch {
      const errText =
        "Could not reach the server assistant endpoint. Switch to Local-only mode for offline on-device answers.";
      setApiNotice(errText);
      onMessagesChange([
        ...nextMessages,
        {
          id: `msg-e-${Date.now() + 1}`,
          role: "assistant",
          text: errText,
          timestamp: new Date().toISOString(),
          source: "error",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const remainingBudget = summary.monthlyBudgetRemaining;
  const overBudget = remainingBudget < 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Context Rail */}
      <aside className="space-y-5 lg:col-span-4">
        <div className="holo-dark-prism-wrap">
          <section className="holo-dark-prism p-5 text-white">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-white">
                Grounded Ledger Context
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-cyan-300">
                {summary.monthLabel}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Strictly answers from your recorded figures ({transactions.length}{" "}
              {transactions.length === 1 ? "entry" : "entries"}).
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs">
              <div>
                <dt className="text-slate-300">Monthly income</dt>
                <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-cyan-300">
                  {formatCurrency(summary.totalIncome)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-300">Monthly expenses</dt>
                <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                  {formatCurrency(summary.totalExpenses)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-300">
                  {overBudget ? "Over monthly cap" : "Budget remaining"}
                </dt>
                <dd
                  className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                    overBudget ? "text-amber-300" : "text-white"
                  }`}
                >
                  {formatCurrency(Math.abs(remainingBudget))}
                </dd>
              </div>
              <div>
                <dt className="text-slate-300">Health score</dt>
                <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-indigo-200">
                  {healthScore.hasData && healthScore.score !== null
                    ? `${healthScore.score}/100 · ${healthScore.grade}`
                    : "Needs data"}
                </dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-white/10 pt-3 text-[11px] text-slate-300">
              {forecast.isReliable && forecast.monthlyEstimate !== null ? (
                <span>
                  Month-end estimate:{" "}
                  <strong className="font-mono font-semibold tabular-nums text-white">
                    {formatCurrency(forecast.monthlyEstimate)}
                  </strong>{" "}
                  (estimate only)
                </span>
              ) : (
                <span>Forecast pending: add at least 5 expenses across 3+ days.</span>
              )}
            </div>
          </section>
        </div>

        {/* Mode Toggle & Quick Questions */}
        <section className="glass-panel rounded-[24px] p-5">
          <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white">
            Processing Mode
          </h3>

          <div
            role="group"
            aria-label="Assistant processing mode"
            className="glass-row mt-3 grid grid-cols-2 gap-1 rounded-full p-1"
          >
            <button
              type="button"
              onClick={() => {
                setMode("local");
                setApiNotice(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                mode === "local"
                  ? "bg-[#4F46E5] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Local-only
            </button>
            <button
              type="button"
              onClick={() => setMode("gemini")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                mode === "gemini"
                  ? "bg-[#4F46E5] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Gemini AI
            </button>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {mode === "local" ? (
              <>
                <strong className="font-semibold text-slate-950 dark:text-white">
                  Privacy mode active:
                </strong>{" "}
                Questions are answered locally in your browser without sending financial data to
                external services.
              </>
            ) : (
              <>
                <strong className="font-semibold text-slate-950 dark:text-white">
                  Opt-in Gemini mode:
                </strong>{" "}
                Summarized transactions and budgets are sent to the server-side Gemini endpoint
                when you ask a question.{" "}
                {serverGeminiConfigured === false && (
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    Server GEMINI_API_KEY is not configured — add it in Settings &gt; Secrets or
                    use Local-only.
                  </span>
                )}
              </>
            )}
          </p>

          <div className="mt-5 border-t border-slate-200/70 pt-4 dark:border-white/10">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Quick Questions
            </h3>
            <div className="mt-2.5 space-y-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSend(prompt)}
                  className="glass-row group flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition-all hover:text-indigo-700 disabled:opacity-50 dark:text-slate-200 dark:hover:text-white"
                >
                  <span>{prompt}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </section>
      </aside>

      {/* Right Frosted Chat Workspace */}
      <section className="glass-panel flex h-[calc(100vh-11.5rem)] min-h-[540px] flex-col overflow-hidden rounded-[24px] lg:col-span-8">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 px-6 py-4 dark:border-white/10">
          <div>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              AI Financial Assistant
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Grounded in your recorded transactions and budgets · Educational support only
            </p>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onMessagesChange([])}
              aria-label="Clear chat history"
              className="glass-row inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-rose-600 dark:text-slate-300 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear chat
            </button>
          )}
        </div>

        {apiNotice && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 border-b border-amber-200/80 bg-amber-50/90 px-6 py-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              {apiNotice}
            </span>
            <button
              type="button"
              onClick={() => {
                setMode("local");
                setApiNotice(null);
              }}
              className="shrink-0 font-bold underline underline-offset-2 whitespace-nowrap"
            >
              Switch to Local-only
            </button>
          </div>
        )}

        {/* Messages Stream */}
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-lg shadow-indigo-500/25">
                <Sparkles className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-bold text-slate-950 dark:text-white">
                Ask about your spending, budget, or forecast
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Pick a quick question on the left or type your own below. If your recorded ledger
                doesn&apos;t support an answer, SmartSpend AI will say so honestly instead of
                guessing.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-md shadow-indigo-500/20"
                      : msg.source === "error"
                      ? "border border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100"
                      : "glass-row text-slate-800 dark:text-slate-100"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.text}</div>
                  {msg.role === "assistant" && (
                    <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {msg.source === "gemini"
                        ? "Answered via Gemini (server-side)"
                        : msg.source === "error"
                        ? "Assistant notice"
                        : "Answered locally in your browser"}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="glass-row rounded-2xl px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                Analyzing your recorded transactions and budgets...
              </div>
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="border-t border-slate-200/70 bg-white/45 px-6 py-4 backdrop-blur-md dark:border-white/10 dark:bg-white/5"
        >
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask e.g. 'How much did I spend on food?' or 'Will I stay under budget?'"
              aria-label="Ask the financial assistant"
              disabled={loading}
              className="glass-input flex-1 rounded-full px-4 py-2.5 text-sm text-slate-950 outline-none disabled:opacity-60 dark:text-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Budgeting and educational support only — not professional financial, tax, or legal
            advice.
          </p>
        </form>
      </section>
    </div>
  );
}
