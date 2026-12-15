import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lightbulb,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  BudgetConfig,
  ForecastResult,
  MonthlyHistoryPoint,
  MonthlySummary,
  SavingsSuggestion,
  SpendingInsight,
  WeeklySeriesPoint,
} from "../types/finance";
import { formatCompactCurrency, formatCurrency } from "../lib/analytics";
import { AnimatedCurrency } from "./AnimatedNumber";

interface InsightsViewProps {
  budgets: BudgetConfig;
  summary: MonthlySummary;
  forecast: ForecastResult;
  insights: SpendingInsight[];
  suggestions: SavingsSuggestion[];
  weeklySeries: WeeklySeriesPoint[];
  monthlyHistory: MonthlyHistoryPoint[];
  isDark: boolean;
  onAddTransaction: () => void;
}

export function InsightsView({
  budgets,
  summary,
  forecast,
  insights,
  suggestions,
  weeklySeries,
  monthlyHistory,
  isDark,
  onAddTransaction,
}: InsightsViewProps) {
  const [analyticsTab, setAnalyticsTab] = useState<"daily" | "weekly" | "savings" | "categories">(
    "daily"
  );

  const confidenceLabels: Record<ForecastResult["confidenceLevel"], string> = {
    insufficient: "Insufficient history",
    low: "Early estimate (limited history)",
    moderate: "Moderate basis",
    solid: "Strong recent history",
  };

  const monthlyProjectedOver =
    forecast.isReliable &&
    forecast.monthlyEstimate !== null &&
    forecast.monthlyEstimate > budgets.monthlyLimit;

  const maxCategoryValue = Math.max(
    1,
    ...forecast.categoryEstimates.map((c) => Math.max(c.actualThisMonth, c.estimatedMonthly ?? 0))
  );

  const dailyRecorded = summary.dailySeries.filter((d) => d.actualDaily !== null);
  const gridStroke = isDark ? "rgba(148,163,184,0.14)" : "rgba(148,163,184,0.28)";
  const axisTick = isDark ? "#94a3b8" : "#64748b";
  const tooltipStyle = {
    backgroundColor: "#141736",
    border: "1px solid rgba(165,180,252,0.3)",
    borderRadius: "14px",
    color: "#f8fafc",
    fontSize: "12px",
  };

  return (
    <div className="space-y-5">
      {/* Section 1: Glowing Iridescent-Rim Dark Prism Forecast Hero */}
      {!forecast.isReliable ? (
        <section className="glass-panel rounded-[24px] p-6">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-200/70 pb-4 dark:border-white/10 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  AI Expense Predictions &amp; Forecast Model
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Forecast window: {forecast.forecastPeriodLabel} ·{" "}
                {confidenceLabels[forecast.confidenceLevel]}
              </p>
            </div>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Estimates only — not guaranteed outcomes
            </p>
          </div>

          <div className="mt-5 flex items-start gap-3.5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                Not enough reliable history to generate an expense forecast
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {forecast.insufficientReason}
              </p>
              <p className="mt-4 text-xs font-semibold text-slate-800 dark:text-slate-200">
                What data would help unlock forecasts:
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                {forecast.recommendedDataSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={onAddTransaction}
                className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Expense Entry
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="holo-dark-prism-wrap">
          <div className="holo-dark-prism overflow-hidden text-white">
            <div className="flex flex-col justify-between gap-2 border-b border-white/10 px-6 py-5 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold tracking-tight text-white">
                    AI Expense Predictions &amp; Forecast Model
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-300">
                  Forecast window: {forecast.forecastPeriodLabel} ·{" "}
                  {confidenceLabels[forecast.confidenceLevel]}
                </p>
              </div>
              <span className="inline-flex self-start rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-cyan-200 sm:self-auto">
                Estimate only — not guaranteed
              </span>
            </div>

            <div className="grid grid-cols-1 divide-y divide-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-6">
                <p className="text-xs font-medium text-slate-300">Estimated daily variable spend</p>
                <div className="mt-2 text-3xl font-bold tracking-tight text-white">
                  <AnimatedCurrency value={forecast.dailyEstimate ?? 0} />
                </div>
                <p className="mt-2 text-xs text-slate-400">Estimate only · excludes fixed Bills</p>
              </div>

              <div className="p-6">
                <p className="text-xs font-medium text-slate-300">Estimated upcoming 7-day spend</p>
                <div className="mt-2 text-3xl font-bold tracking-tight text-white">
                  <AnimatedCurrency value={forecast.weeklyEstimate ?? 0} />
                </div>
                <p className="mt-2 text-xs text-slate-400">Estimate only · 7-day variable projection</p>
              </div>

              <div className="p-6">
                <p className="text-xs font-medium text-slate-300">Estimated month-end total</p>
                <div
                  className={`mt-2 text-3xl font-bold tracking-tight ${
                    monthlyProjectedOver ? "text-amber-300" : "text-cyan-300"
                  }`}
                >
                  <AnimatedCurrency value={forecast.monthlyEstimate ?? 0} />
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs">
                  {monthlyProjectedOver ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                      <span className="font-medium text-amber-200">
                        Projected over {formatCurrency(budgets.monthlyLimit)} cap
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
                      <span className="font-medium text-cyan-200">
                        On pace under {formatCurrency(budgets.monthlyLimit)} cap
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                  MTD {formatCurrency(summary.totalExpenses)} + est.{" "}
                  {formatCurrency(forecast.remainingMonthProjectedSpend ?? 0)}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 2: Interactive Visual Analytics Suite */}
      <section className="glass-panel rounded-[24px] p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Interactive Visual Analytics
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {analyticsTab === "daily"
                ? `Daily spending pattern across ${summary.monthLabel}`
                : analyticsTab === "weekly"
                ? "Weekly spending vs. income across the past 6 weeks"
                : analyticsTab === "savings"
                ? "Monthly Income, Expenses, and Net Savings trend"
                : "Highest spending categories ranked by total INR"}
            </p>
          </div>

          <div
            role="group"
            aria-label="Analytics chart selector"
            className="glass-row inline-flex flex-wrap items-center gap-1 rounded-full p-1"
          >
            {(
              [
                { id: "daily", label: "Daily" },
                { id: "weekly", label: "Weekly" },
                { id: "savings", label: "Savings Trend" },
                { id: "categories", label: "Top Categories" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAnalyticsTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  analyticsTab === tab.id
                    ? "bg-[#4F46E5] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 h-76 w-full">
          {analyticsTab === "categories" && summary.categoryBreakdown.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/40 text-center dark:border-white/15 dark:bg-white/5">
              <p className="text-sm font-semibold text-slate-950 dark:text-white">
                No category expenses yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add categorized expenses to rank your highest spending areas.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {analyticsTab === "daily" ? (
                <BarChart data={dailyRecorded} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dailyIndigoGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#A5B4FC" stopOpacity={0.35} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: axisTick }}
                    tickLine={false}
                    axisLine={{ stroke: gridStroke }}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCurrency(v)}
                    tick={{ fontSize: 11, fill: axisTick }}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [
                      typeof value === "number" ? formatCurrency(value) : "—",
                      "Daily Spend",
                    ]}
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: "#f8fafc" }}
                    labelStyle={{ color: "#a5b4fc", marginBottom: "4px" }}
                  />
                  <Bar
                    dataKey="actualDaily"
                    fill="url(#dailyIndigoGrad)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                    isAnimationActive={false}
                  />
                </BarChart>
              ) : analyticsTab === "weekly" ? (
                <BarChart data={weeklySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="weekLabel"
                    tick={{ fontSize: 12, fill: axisTick }}
                    tickLine={false}
                    axisLine={{ stroke: gridStroke }}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCurrency(v)}
                    tick={{ fontSize: 11, fill: axisTick }}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      typeof value === "number" ? formatCurrency(value) : "—",
                      String(name),
                    ]}
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: "#f8fafc" }}
                    labelStyle={{ color: "#a5b4fc", marginBottom: "4px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="#06B6D4"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Expenses"
                    fill="#4F46E5"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={false}
                  />
                </BarChart>
              ) : analyticsTab === "savings" ? (
                <ComposedChart
                  data={monthlyHistory}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 12, fill: axisTick }}
                    tickLine={false}
                    axisLine={{ stroke: gridStroke }}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCurrency(v)}
                    tick={{ fontSize: 11, fill: axisTick }}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      typeof value === "number" ? formatCurrency(value) : "—",
                      String(name),
                    ]}
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: "#f8fafc" }}
                    labelStyle={{ color: "#a5b4fc", marginBottom: "4px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="#06B6D4"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Expenses"
                    fill="#4F46E5"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="savings"
                    name="Net Savings"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "#ffffff", stroke: "#10B981", strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              ) : (
                <BarChart
                  data={summary.categoryBreakdown}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => formatCompactCurrency(v)}
                    tick={{ fontSize: 11, fill: axisTick }}
                    tickLine={false}
                    axisLine={{ stroke: gridStroke }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    tick={{ fontSize: 12, fill: axisTick }}
                    tickLine={false}
                    axisLine={false}
                    width={80}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [
                      typeof value === "number" ? formatCurrency(value) : "—",
                      "Spent this month",
                    ]}
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: "#f8fafc" }}
                    labelStyle={{ color: "#a5b4fc", marginBottom: "4px" }}
                  />
                  <Bar dataKey="amount" radius={[0, 8, 8, 0]} maxBarSize={24} isAnimationActive={false}>
                    {summary.categoryBreakdown.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Section 3: Forecast Drivers & Category Monthly Estimates */}
      {forecast.isReliable && (
        <section className="glass-panel rounded-[24px]">
          <div className="p-6">
            <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white">
              Main Reasons Behind This Estimate
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {forecast.drivers.map((d, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600 dark:bg-cyan-400"
                    aria-hidden="true"
                  />
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-slate-200/70 p-6 dark:border-white/10">
            <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-baseline">
              <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white">
                Category-Level Monthly Predictions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Shown only for categories with at least 2 recent expense entries
              </p>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-slate-500 dark:border-white/10 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">Category</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Actual MTD</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Predicted Month</th>
                    <th className="hidden py-2.5 px-4 font-semibold md:table-cell">Relative Scale</th>
                    <th className="py-2.5 pl-4 font-semibold">Basis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/8">
                  {forecast.categoryEstimates.map((cat) => {
                    const actualPct = Math.min(100, (cat.actualThisMonth / maxCategoryValue) * 100);
                    const estPct =
                      cat.reliable && cat.estimatedMonthly !== null
                        ? Math.min(100, (cat.estimatedMonthly / maxCategoryValue) * 100)
                        : actualPct;
                    return (
                      <tr
                        key={cat.category}
                        className="hover:bg-white/60 dark:hover:bg-white/5"
                      >
                        <td className="py-3 pr-4 font-semibold text-slate-950 dark:text-white">
                          {cat.label}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(cat.actualThisMonth)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-indigo-700 dark:text-cyan-300">
                          {cat.reliable && cat.estimatedMonthly !== null
                            ? formatCurrency(cat.estimatedMonthly)
                            : "—"}
                        </td>
                        <td className="hidden w-36 py-3 px-4 md:table-cell">
                          <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                            <div
                              className="absolute inset-y-0 left-0 rounded-full bg-cyan-400/75"
                              style={{ width: `${estPct}%` }}
                            />
                            <div
                              className="absolute inset-y-0 left-0 rounded-full bg-[#4F46E5]"
                              style={{ width: `${actualPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 pl-4 text-slate-600 dark:text-slate-400">{cat.note}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="mt-4 border-t border-slate-200/70 pt-3.5 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
              Reminder: Every forecast is an estimate calculated from recorded history. Indigo bar =
              actual MTD; cyan bar = projected full-month estimate.
            </p>
          </div>
        </section>
      )}

      {/* Section 4: Unusual Spending Detection & Smart Savings Recommendations */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-[24px] p-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Spending Pattern Analysis &amp; Unusual Activity
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Detects accelerating categories, outlier purchases, and savings pace shifts.
          </p>

          {insights.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-300/80 bg-white/40 p-6 text-center dark:border-white/15 dark:bg-white/5">
              <p className="text-sm font-semibold text-slate-950 dark:text-white">
                No anomalies detected yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Record expenses across several days to surface pattern changes and outlier
                purchases.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {insights.map((item) => (
                <article key={item.id} className="glass-row rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${
                          item.severity === "warning"
                            ? "bg-amber-500"
                            : item.severity === "positive"
                            ? "bg-emerald-500"
                            : "bg-indigo-600"
                        }`}
                      >
                        {item.severity === "warning" ? (
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : item.severity === "positive" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Info className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/85 px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-slate-800 dark:bg-white/10 dark:text-slate-200">
                      {item.metricLabel}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Smart Savings Recommendations */}
        <div className="glass-panel rounded-[24px] p-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Smart Savings Recommendations
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Personalized, practical suggestions grounded in your actual transaction history.
          </p>

          {suggestions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-300/80 bg-white/40 p-6 text-center dark:border-white/15 dark:bg-white/5">
              <p className="text-sm font-semibold text-slate-950 dark:text-white">
                No recommendations yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add a few categorized expenses so SmartSpend AI can estimate realistic savings.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {suggestions.map((s) => (
                <article key={s.id} className="glass-row rounded-2xl p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white">{s.title}</h3>
                    {s.estimatedMonthlySavings !== null && s.estimatedMonthlySavings > 0 && (
                      <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                        Est. ~{formatCurrency(s.estimatedMonthlySavings)}/mo
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{s.rationale}</p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {s.actionStep}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
