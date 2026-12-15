import React, { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  FileBarChart2,
  Info,
  Paperclip,
  Pencil,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  type AppNotification,
  type BudgetConfig,
  type FinancialHealthScore,
  type ForecastResult,
  type MonthlyHistoryPoint,
  type MonthlySummary,
  type NavTab,
  type SpendingInsight,
  type Transaction,
  type WeeklySeriesPoint,
} from "../types/finance";
import {
  formatCompactCurrency,
  formatCurrency,
  formatShortDate,
} from "../lib/analytics";
import { AnimatedCurrency } from "./AnimatedNumber";
import { CategoryIcon } from "./CategoryIcon";

interface DashboardViewProps {
  transactions: Transaction[];
  budgets: BudgetConfig;
  summary: MonthlySummary;
  forecast: ForecastResult;
  healthScore: FinancialHealthScore;
  weeklySeries: WeeklySeriesPoint[];
  monthlyHistory: MonthlyHistoryPoint[];
  notifications: AppNotification[];
  insights: SpendingInsight[];
  savingsGoal: number;
  budgetAlertThreshold: number;
  isDark: boolean;
  onNavigate: (tab: NavTab) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onRequestRemoveDemoData: () => void;
  onRestoreDemoData: () => void;
}

const CATEGORY_COLOR_MAP: Record<string, string> = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.value, c.color])
);

function EmvChipSvg({ light = false }: { light?: boolean }) {
  const stroke = light ? "rgba(255,255,255,0.72)" : "rgba(15,23,42,0.38)";
  const fill = light ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.55)";
  return (
    <svg width="36" height="26" viewBox="0 0 36 26" fill="none" aria-hidden="true">
      <rect x="0.75" y="0.75" width="34.5" height="24.5" rx="5" fill={fill} stroke={stroke} strokeWidth="1.2" />
      <path d="M12 1V25M24 1V25M1 9H12M24 9H35M1 17H12M24 17H35" stroke={stroke} strokeWidth="1" />
    </svg>
  );
}

function DualCirclesMark() {
  return (
    <div className="flex items-center" aria-hidden="true">
      <span className="h-6 w-6 rounded-full bg-rose-500/90 shadow-xs" />
      <span className="-ml-2.5 h-6 w-6 rounded-full bg-amber-400/90 shadow-xs" />
    </div>
  );
}

export function DashboardView({
  transactions,
  budgets,
  summary,
  forecast,
  healthScore,
  weeklySeries,
  monthlyHistory,
  notifications,
  insights,
  savingsGoal,
  budgetAlertThreshold,
  isDark,
  onNavigate,
  onAddTransaction,
  onEditTransaction,
  onRequestRemoveDemoData,
  onRestoreDemoData,
}: DashboardViewProps) {
  const [chartMode, setChartMode] = useState<"monthly" | "weekly" | "comparison">("monthly");
  const [activityMode, setActivityMode] = useState<"recent" | "alerts">("recent");

  const recentTransactions = transactions.slice(0, 6);
  const budgetExceeded = summary.monthlyBudgetRemaining < 0;
  const budgetApproaching = !budgetExceeded && summary.monthlyBudgetPercentUsed >= budgetAlertThreshold;
  const forecastExceedsBudget =
    forecast.isReliable &&
    forecast.monthlyEstimate !== null &&
    forecast.monthlyEstimate > budgets.monthlyLimit;

  const savingsProgressPct =
    savingsGoal > 0 ? Math.max(0, Math.min(100, (summary.netSavings / savingsGoal) * 100)) : 0;

  const gridStroke = isDark ? "rgba(148,163,184,0.14)" : "rgba(148,163,184,0.28)";
  const axisTick = isDark ? "#94a3b8" : "#64748b";
  const tooltipStyle = {
    backgroundColor: isDark ? "#131736" : "#161938",
    border: "1px solid rgba(165,180,252,0.3)",
    borderRadius: "14px",
    color: "#f8fafc",
    fontSize: "12px",
    boxShadow: "0 12px 30px -10px rgba(15,23,42,0.45)",
  };

  // Sample sparse daily data cleanly for the combo bar + hollow-node line chart
  const monthlyComboData = summary.dailySeries.map((pt) => ({
    ...pt,
    barSpend: pt.actualDaily ?? 0,
  }));

  // Radial gauge geometry for AI Financial Health Score inside Dark Metallic Prism Card
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    healthScore.hasData && healthScore.score !== null
      ? ringCircumference * (1 - healthScore.score / 100)
      : ringCircumference;

  return (
    <div className="space-y-5">
      {/* Row 0: Quick Filter Pill Strip (Signature Reference Header Strip) */}
      <section className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="group"
          aria-label="Quick chart and view filters"
          className="flex flex-wrap items-center gap-2"
        >
          {(
            [
              { id: "monthly", label: "Monthly cap" },
              { id: "weekly", label: "Weekly flow" },
              { id: "comparison", label: "Income vs Expense" },
            ] as const
          ).map((pill) => {
            const active = chartMode === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setChartMode(pill.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-md shadow-indigo-500/25"
                    : "glass-row text-slate-700 hover:text-indigo-700 dark:text-slate-200 dark:hover:text-white"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onNavigate("budgets")}
            className="glass-row rounded-full px-4 py-2 text-xs font-semibold text-slate-700 transition-all hover:text-indigo-700 dark:text-slate-200 dark:hover:text-white whitespace-nowrap"
          >
            Budget limits
          </button>
          <button
            type="button"
            onClick={() => onNavigate("insights")}
            className="glass-row rounded-full px-4 py-2 text-xs font-semibold text-slate-700 transition-all hover:text-indigo-700 dark:text-slate-200 dark:hover:text-white whitespace-nowrap"
          >
            AI Forecast
          </button>
        </div>

        {summary.demoCount > 0 && (
          <button
            type="button"
            onClick={onRequestRemoveDemoData}
            className="glass-row inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Remove {summary.demoCount} demo rows</span>
          </button>
        )}
      </section>

      {/* Row 1: Unified Frosted Glass KPI Summary Strip (Reference Top Metric Container) */}
      <section
        aria-label="Core monthly financial metrics"
        className="glass-panel rounded-[24px] p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-slate-200/70 dark:xl:divide-white/10">
          {/* Metric 1: Total Spend */}
          <div className="xl:pr-5">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total spend ({summary.monthLabel})
            </p>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-[28px]">
              <AnimatedCurrency value={summary.totalExpenses} />
            </div>
            <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              Avg {formatCurrency(summary.averageDailyExpense)}/day · Today{" "}
              {formatCurrency(summary.todayExpenses)}
            </p>
          </div>

          {/* Metric 2: Remaining Budget */}
          <div className="xl:px-5">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Remaining budget
            </p>
            <div
              className={`mt-1.5 text-2xl font-bold tracking-tight sm:text-[28px] ${
                budgetExceeded
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-950 dark:text-white"
              }`}
            >
              <AnimatedCurrency value={summary.monthlyBudgetRemaining} />
            </div>
            <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {Math.round(summary.monthlyBudgetPercentUsed)}% of{" "}
              {formatCurrency(budgets.monthlyLimit)} · {summary.daysRemaining}d left
            </p>
          </div>

          {/* Metric 3: Total Income & Monthly Savings */}
          <div className="xl:px-5">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total income
            </p>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 sm:text-[28px]">
              <AnimatedCurrency value={summary.totalIncome} />
            </div>
            <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              Net savings: {formatCurrency(summary.netSavings, summary.netSavings > 0)}
              {summary.savingsRate !== null ? ` (${summary.savingsRate}%)` : ""}
            </p>
          </div>

          {/* Metric 4: Active Alerts & Quick Actions (Matching Reference Right Controls) */}
          <div className="flex items-center justify-between gap-3 xl:pl-5">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Active alerts
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white sm:text-[28px]">
                {notifications.length}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {notifications.length === 0 ? "All caps on track" : "Budget & pace notices"}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onAddTransaction}
                aria-label="Quick add transaction"
                title="Add transaction"
                className="glass-row flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition-transform hover:scale-105 hover:text-indigo-600 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivityMode("alerts");
                }}
                aria-label={`View ${notifications.length} active alerts`}
                title="View active alerts"
                className={`flex h-10 min-w-10 items-center justify-center rounded-full px-3 font-mono text-sm font-bold text-white shadow-md transition-transform hover:scale-105 ${
                  notifications.length > 0
                    ? "bg-rose-500 shadow-rose-500/30"
                    : "bg-emerald-500 shadow-emerald-500/30"
                }`}
              >
                {notifications.length}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Forecast Warning Banner (when projected over budget) */}
      {forecastExceedsBudget && forecast.monthlyEstimate !== null && (
        <div
          role="status"
          className="glass-panel flex flex-col justify-between gap-3 rounded-2xl border-amber-300/80 px-5 py-3.5 dark:border-amber-500/30 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 sm:text-sm">
              <strong className="font-semibold text-slate-950 dark:text-white">
                Projected month-end warning:
              </strong>{" "}
              Estimated total is{" "}
              <strong className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                {formatCurrency(forecast.monthlyEstimate)}
              </strong>{" "}
              vs.{" "}
              <strong className="font-mono tabular-nums">
                {formatCurrency(budgets.monthlyLimit)}
              </strong>{" "}
              monthly cap (+{formatCurrency(forecast.monthlyEstimate - budgets.monthlyLimit)}{" "}
              estimate).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("budgets")}
            className="glass-row inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap"
          >
            Review limits
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Row 2: 3 Holographic Iridescent Virtual Account & Budget Cards (Reference Signature Row) */}
      <section aria-label="Holographic financial overview cards" className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Card 1: Personal Balance (Cyan-Rose-Lavender Prism) */}
        <div className="holo-card-base holo-card-1 flex flex-col justify-between rounded-[24px] p-5 text-slate-950 transition-transform duration-200 hover:-translate-y-0.5">
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div>
              <span className="font-display text-base font-bold tracking-tight text-slate-950">
                Personal
              </span>
              <span className="ml-2 text-xs font-semibold text-slate-900/70">Balance</span>
            </div>
            <button
              type="button"
              onClick={onAddTransaction}
              aria-label="Add transaction to personal balance"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md shadow-emerald-600/25 transition-transform hover:scale-105"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="relative z-10 my-4 flex items-center justify-between">
            <EmvChipSvg light={false} />
            <span className="font-mono text-xs font-semibold tabular-nums text-slate-900/75">
              {transactions.length} entries
            </span>
          </div>

          <div className="relative z-10 flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold text-slate-900/75">Total Balance</p>
              <div className="mt-0.5 text-2xl font-bold tracking-tight text-slate-950">
                <AnimatedCurrency value={summary.totalBalance} />
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("transactions")}
              className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-slate-950 shadow-xs transition-colors hover:bg-white whitespace-nowrap"
            >
              Active
            </button>
          </div>
        </div>

        {/* Card 2: Monthly Budget (Royal Indigo -> Aqua Prism) */}
        <button
          type="button"
          onClick={() => onNavigate("budgets")}
          className="holo-card-base holo-card-2 flex flex-col justify-between rounded-[24px] p-5 text-left text-white transition-transform duration-200 hover:-translate-y-0.5"
        >
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="font-display text-base font-bold tracking-tight text-white">
              Monthly Cap
            </span>
            <span className="font-mono text-xs font-semibold text-white/90">
              {Math.round(summary.monthlyBudgetPercentUsed)}% used
            </span>
          </div>

          <div className="relative z-10 my-4 flex items-center justify-between">
            <EmvChipSvg light={true} />
            <span className="font-mono text-xs font-medium tabular-nums text-white/85">
              Safe {formatCurrency(summary.safeDailySpendRemaining)}/d
            </span>
          </div>

          <div className="relative z-10 flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-white/80">
                Budget Limit {formatCurrency(budgets.monthlyLimit)}
              </p>
              <div className="mt-0.5 text-2xl font-bold tracking-tight text-white">
                <AnimatedCurrency value={summary.monthlyBudgetRemaining} />
              </div>
            </div>
            <DualCirclesMark />
          </div>
        </button>

        {/* Card 3: Savings Vault (Periwinkle -> Violet-Cyan Prism) */}
        <button
          type="button"
          onClick={() => onNavigate("reports")}
          className="holo-card-base holo-card-3 flex flex-col justify-between rounded-[24px] p-5 text-left text-white transition-transform duration-200 hover:-translate-y-0.5"
        >
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="font-display text-base font-bold tracking-tight text-white">
              Savings Vault
            </span>
            <span className="rounded-full bg-white/25 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur-xs">
              {Math.round(savingsProgressPct)}% goal
            </span>
          </div>

          <div className="relative z-10 my-4 flex items-center justify-between">
            <EmvChipSvg light={true} />
            <span className="font-mono text-xs font-medium tabular-nums text-white/90">
              Goal {formatCurrency(savingsGoal)}
            </span>
          </div>

          <div className="relative z-10 flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-white/85">Monthly Net Savings</p>
              <div className="mt-0.5 text-2xl font-bold tracking-tight text-white">
                <AnimatedCurrency value={summary.netSavings} showSign={summary.netSavings > 0} />
              </div>
            </div>
            <DualCirclesMark />
          </div>
        </button>
      </section>

      {/* Row 3: Bento Analytics & Budget Controls (8-Col Chart + 4-Col Controls & Dark Prism Health Card) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 Columns: Frosted Glass Monthly Cap Chart + Category Breakdown */}
        <div className="space-y-6 lg:col-span-8">
          <div className="glass-panel rounded-[24px] p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  {chartMode === "monthly"
                    ? "Monthly Cap & Cashflow Trajectory"
                    : chartMode === "weekly"
                    ? "Weekly Spending vs. Income"
                    : "Income vs. Expenses Comparison"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {chartMode === "monthly"
                    ? "Daily INR spending bars overlaid with cumulative trend & AI forecast"
                    : chartMode === "weekly"
                    ? "Past 6 weeks inflows vs. outflows in INR"
                    : "Month-over-month income, expenses, and net savings"}
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-xs font-semibold sm:self-auto ${
                  budgetExceeded
                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    : budgetApproaching || forecastExceedsBudget
                    ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    budgetExceeded
                      ? "bg-rose-500"
                      : budgetApproaching || forecastExceedsBudget
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {budgetExceeded
                    ? "Over monthly cap"
                    : forecastExceedsBudget
                    ? "Pace above cap"
                    : "Budget on track"}
                </span>
              </span>
            </div>

            {summary.totalExpenses === 0 && summary.totalIncome === 0 ? (
              <div className="mt-6 flex h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/40 p-6 text-center dark:border-white/15 dark:bg-white/5">
                <p className="text-sm font-semibold text-slate-950 dark:text-white">
                  No transactions recorded for {summary.monthLabel} yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-600 dark:text-slate-400">
                  Add your first income or expense in INR to unlock interactive charts and forecasts.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={onAddTransaction}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Transaction
                  </button>
                  <button
                    type="button"
                    onClick={onRestoreDemoData}
                    className="glass-row rounded-full px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Load sample data
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === "monthly" ? (
                    <ComposedChart
                      data={monthlyComboData}
                      margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="indigoGlassBar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.85} />
                          <stop offset="100%" stopColor="#A5B4FC" stopOpacity={0.28} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: axisTick }}
                        tickLine={false}
                        axisLine={{ stroke: gridStroke }}
                        interval="preserveStartEnd"
                        minTickGap={26}
                      />
                      <YAxis
                        tickFormatter={(v: number) => formatCompactCurrency(v)}
                        tick={{ fontSize: 11, fill: axisTick }}
                        tickLine={false}
                        axisLine={false}
                        width={56}
                      />
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => {
                          if (typeof value !== "number") return ["—", String(name)];
                          const label =
                            name === "cumulativeActual"
                              ? "Cumulative spend"
                              : name === "cumulativeForecast"
                              ? "AI Forecast (est.)"
                              : name === "barSpend"
                              ? "Daily spend"
                              : "Budget pace";
                          return [formatCurrency(value), label];
                        }}
                        contentStyle={tooltipStyle}
                        itemStyle={{ color: "#f8fafc" }}
                        labelStyle={{ color: "#a5b4fc", marginBottom: "4px" }}
                      />
                      <Bar
                        dataKey="barSpend"
                        fill="url(#indigoGlassBar)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={18}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="budgetPace"
                        stroke={isDark ? "#64748b" : "#94a3b8"}
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="cumulativeActual"
                        stroke="#4F46E5"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: "#ffffff", stroke: "#4F46E5", strokeWidth: 2 }}
                        activeDot={{ r: 5, fill: "#ffffff", stroke: "#4F46E5", strokeWidth: 2.5 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                      {forecast.isReliable && (
                        <Line
                          type="monotone"
                          dataKey="cumulativeForecast"
                          stroke="#06B6D4"
                          strokeWidth={2.25}
                          strokeDasharray="5 5"
                          dot={false}
                          connectNulls={false}
                          isAnimationActive={false}
                        />
                      )}
                    </ComposedChart>
                  ) : chartMode === "weekly" ? (
                    <BarChart data={weeklySeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="indigoWeekly" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.95} />
                          <stop offset="100%" stopColor="#818CF8" stopOpacity={0.45} />
                        </linearGradient>
                        <linearGradient id="cyanWeekly" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#06B6D4" stopOpacity={0.95} />
                          <stop offset="100%" stopColor="#67E8F9" stopOpacity={0.45} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                      <XAxis
                        dataKey="weekLabel"
                        tick={{ fontSize: 11, fill: axisTick }}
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
                          name === "income" ? "Income" : "Expenses",
                        ]}
                        contentStyle={tooltipStyle}
                        itemStyle={{ color: "#f8fafc" }}
                        labelStyle={{ color: "#a5b4fc", marginBottom: "4px" }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="income"
                        name="Income"
                        fill="url(#cyanWeekly)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={30}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="expenses"
                        name="Expenses"
                        fill="url(#indigoWeekly)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={30}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  ) : (
                    <BarChart data={monthlyHistory} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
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
                        maxBarSize={38}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="expenses"
                        name="Expenses"
                        fill="#4F46E5"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={38}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="savings"
                        name="Net Savings"
                        fill="#10B981"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={38}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}

            {/* Compact Category Breakdown + Progress Bar Strip inside Left Column */}
            {summary.categoryBreakdown.length > 0 && (
              <div className="mt-6 grid grid-cols-1 gap-5 border-t border-slate-200/70 pt-5 dark:border-white/10 sm:grid-cols-12 sm:items-center">
                <div className="relative h-36 sm:col-span-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={summary.categoryBreakdown}
                        dataKey="amount"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={64}
                        paddingAngle={2.5}
                        stroke={isDark ? "#131936" : "#ffffff"}
                        strokeWidth={2}
                        isAnimationActive={false}
                      >
                        {summary.categoryBreakdown.map((entry) => (
                          <Cell key={entry.category} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          typeof value === "number" ? formatCurrency(value) : "—",
                          String(name),
                        ]}
                        contentStyle={tooltipStyle}
                        itemStyle={{ color: "#f8fafc" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Categories
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-950 dark:text-white">
                      {formatCompactCurrency(summary.totalExpenses)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:col-span-8 sm:grid-cols-2">
                  {summary.categoryBreakdown.slice(0, 6).map((item) => {
                    const catLimit = budgets.categoryLimits[item.category];
                    const overCat = Boolean(catLimit && item.amount > catLimit);
                    return (
                      <div
                        key={item.category}
                        className="glass-row flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                            {item.label}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 font-mono font-semibold tabular-nums ${
                            overCat
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-slate-900 dark:text-slate-200"
                          }`}
                        >
                          {formatCurrency(item.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right 4 Columns: Frosted Budget Controls + Glowing Dark Prism AI Health Score Card */}
        <div className="flex flex-col gap-5 lg:col-span-4">
          {/* Frosted Budget Action Controls (Reference "Budget: Set limits >" Card) */}
          <div className="glass-panel rounded-[24px] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                Budget
              </h2>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">
                {Math.round(summary.monthlyBudgetPercentUsed)}% cap
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate("budgets")}
                className="glass-row group flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left transition-all"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white shadow-sm shadow-rose-500/25">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-950 dark:text-white">Set limits</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Daily &amp; monthly INR caps
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("reports")}
                className="glass-row group flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left transition-all"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-600 text-white shadow-sm dark:bg-slate-500">
                    <FileBarChart2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-950 dark:text-white">
                      Monthly report
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      CSV &amp; print-ready summary
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("insights")}
                className="glass-row group flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left transition-all"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm shadow-emerald-500/25">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-950 dark:text-white">
                      AI audit &amp; forecast
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {forecast.isReliable && forecast.monthlyEstimate !== null
                        ? `Est. ${formatCurrency(forecast.monthlyEstimate)} this month`
                        : "Track anomalies & trends"}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600"
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Savings Goal Progress Micro-Bar */}
            <div className="mt-4 border-t border-slate-200/70 pt-3.5 dark:border-white/10">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-slate-600 dark:text-slate-300">Savings goal progress</span>
                <span className="font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                  {Math.round(savingsProgressPct)}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#06B6D4] transition-all duration-500"
                  style={{ width: `${savingsProgressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Glowing Holographic-Rim Dark Metallic Spotlight Card (Reference "Upgrade to Metal cards" Inspired) */}
          <div className="holo-dark-prism-wrap flex-1">
            <div className="holo-dark-prism flex h-full flex-col justify-between p-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>AI Financial Health</span>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold tracking-tight text-white">
                    {healthScore.hasData ? healthScore.grade : "AI Health Index"}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {healthScore.summary}
                  </p>
                </div>

                {/* Radial Health Score Ring */}
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                  <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                    <circle
                      cx="40"
                      cy="40"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r={ringRadius}
                      fill="none"
                      stroke={
                        (healthScore.score ?? 0) >= 75
                          ? "#22D3EE"
                          : (healthScore.score ?? 0) >= 55
                          ? "#A78BFA"
                          : "#F43F5E"
                      }
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-lg font-bold tabular-nums text-white">
                      {healthScore.hasData && healthScore.score !== null ? healthScore.score : "—"}
                    </span>
                    <span className="text-[9px] text-slate-300">/100</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate("assistant")}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-950 shadow-md transition-transform hover:scale-[1.02] whitespace-nowrap"
                >
                  <Bot className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  <span>Ask AI</span>
                </button>
                <button
                  type="button"
                  onClick={onAddTransaction}
                  aria-label="Add new transaction"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("insights")}
                  className="inline-flex items-center justify-center gap-1 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  <span>Audit</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Row 4: Frosted Glass Activity & Smart Alerts Table (Reference Bottom Table) */}
      <section className="glass-panel overflow-hidden rounded-[24px] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              {activityMode === "recent" ? "Recent Transactions" : "Smart Alerts & Activity Audit"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {activityMode === "recent"
                ? `Latest ${recentTransactions.length} of ${transactions.length} recorded INR entries`
                : `${notifications.length} budget notices & ${insights.length} AI spending observations`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Activity table view"
              className="glass-row inline-flex items-center gap-1 rounded-full p-1"
            >
              <button
                type="button"
                onClick={() => setActivityMode("recent")}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
                  activityMode === "recent"
                    ? "bg-[#4F46E5] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                Recent Ledger
              </button>
              <button
                type="button"
                onClick={() => setActivityMode("alerts")}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
                  activityMode === "alerts"
                    ? "bg-[#4F46E5] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                Alerts ({notifications.length + insights.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("transactions")}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-800 dark:text-indigo-300 whitespace-nowrap"
            >
              View all →
            </button>
          </div>
        </div>

        {activityMode === "alerts" ? (
          notifications.length === 0 && insights.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-300/80 bg-white/40 p-8 text-center dark:border-white/15 dark:bg-white/5">
              <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-500" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-950 dark:text-white">
                All budgets &amp; spending patterns look healthy
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                No limit breaches or unusual spend anomalies detected right now.
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                    <th className="py-2.5 pr-4">Signal</th>
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4">Metric</th>
                    <th className="py-2.5 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/8">
                  {notifications.map((n) => (
                    <tr key={n.id} className="transition-colors hover:bg-white/55 dark:hover:bg-white/5">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white ${
                              n.severity === "danger"
                                ? "bg-rose-500"
                                : n.severity === "warning"
                                ? "bg-amber-500"
                                : "bg-indigo-600"
                            }`}
                          >
                            {n.severity === "danger" ? (
                              <AlertOctagon className="h-3.5 w-3.5" />
                            ) : n.severity === "warning" ? (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            ) : (
                              <Info className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-950 dark:text-white">{n.title}</p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {n.detail}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-3 px-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            n.severity === "danger"
                              ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              : n.severity === "warning"
                              ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                              : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                          }`}
                        >
                          {n.severity === "danger" ? "Critical" : n.severity === "warning" ? "Warning" : "Notice"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                        Live budget check
                      </td>
                      <td className="whitespace-nowrap py-3 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate(n.targetTab)}
                          className="font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
                        >
                          Review →
                        </button>
                      </td>
                    </tr>
                  ))}
                  {insights.slice(0, 4).map((ins) => (
                    <tr key={ins.id} className="transition-colors hover:bg-white/55 dark:hover:bg-white/5">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white ${
                              ins.severity === "warning"
                                ? "bg-rose-500"
                                : ins.severity === "positive"
                                ? "bg-emerald-500"
                                : "bg-indigo-600"
                            }`}
                          >
                            {ins.severity === "warning" ? (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            ) : ins.severity === "positive" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-950 dark:text-white">{ins.title}</p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {ins.detail}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-3 px-4">
                        <span className="inline-flex rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                          AI Insight
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 px-4 font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {ins.metricLabel}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate("insights")}
                          className="font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
                        >
                          Inspect →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : recentTransactions.length === 0 ? (
          <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/40 px-6 py-10 text-center dark:border-white/15 dark:bg-white/5">
            <p className="text-sm font-semibold text-slate-950 dark:text-white">
              No transactions recorded yet
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Record your income or expenses in INR to populate your dashboard ledger.
            </p>
            <button
              type="button"
              onClick={onAddTransaction}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add First Transaction
            </button>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200/70 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Entry</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="hidden py-2.5 px-4 sm:table-cell">Payment</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 pl-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-white/8">
                {recentTransactions.map((tx) => {
                  const accent =
                    tx.type === "income" ? "#10b981" : CATEGORY_COLOR_MAP[tx.category] ?? "#6366f1";
                  return (
                    <tr
                      key={tx.id}
                      className="group transition-colors hover:bg-white/60 dark:hover:bg-white/5"
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                            style={{ backgroundColor: `${accent}20`, color: accent }}
                          >
                            <CategoryIcon category={tx.category} className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate font-semibold text-slate-950 dark:text-white">
                                {tx.description}
                              </p>
                              {tx.receiptDataUrl && (
                                <Paperclip
                                  className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400"
                                  aria-label="Receipt attached"
                                />
                              )}
                            </div>
                            {tx.isDemo && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                Sample record
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-3 px-4">
                        <span className="inline-flex rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                          {CATEGORY_LABELS[tx.category]}
                        </span>
                      </td>
                      <td className="hidden whitespace-nowrap py-3 px-4 text-xs text-slate-500 dark:text-slate-400 sm:table-cell">
                        {tx.paymentMethod ? PAYMENT_METHOD_LABELS[tx.paymentMethod] : "—"}
                      </td>
                      <td
                        className={`whitespace-nowrap py-3 px-4 text-right font-mono font-bold tabular-nums ${
                          tx.type === "income"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-950 dark:text-white"
                        }`}
                      >
                        {tx.type === "income"
                          ? `+${formatCurrency(tx.amount)}`
                          : `-${formatCurrency(tx.amount)}`}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {formatShortDate(tx.date)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`Edit ${tx.description}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white hover:text-indigo-600 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
