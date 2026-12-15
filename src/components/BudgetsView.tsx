import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Info,
  Save,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  EXPENSE_CATEGORIES,
  type BudgetConfig,
  type ExpenseCategory,
  type ForecastResult,
  type MonthlySummary,
} from "../types/finance";
import { formatCompactCurrency, formatCurrency } from "../lib/analytics";
import { AnimatedCurrency } from "./AnimatedNumber";
import { CategoryIcon } from "./CategoryIcon";

interface BudgetsViewProps {
  budgets: BudgetConfig;
  summary: MonthlySummary;
  forecast: ForecastResult;
  budgetAlertThreshold: number;
  isDark: boolean;
  onSaveBudgets: (next: BudgetConfig) => void;
}

export function BudgetsView({
  budgets,
  summary,
  forecast,
  budgetAlertThreshold,
  isDark,
  onSaveBudgets,
}: BudgetsViewProps) {
  const [dailyInput, setDailyInput] = useState(String(budgets.dailyLimit));
  const [monthlyInput, setMonthlyInput] = useState(String(budgets.monthlyLimit));
  const [categoryInputs, setCategoryInputs] = useState<Record<ExpenseCategory, string>>(() => {
    const initial = {} as Record<ExpenseCategory, string>;
    for (const c of EXPENSE_CATEGORIES) {
      const val = budgets.categoryLimits[c.value];
      initial[c.value] = val ? String(val) : "";
    }
    return initial;
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDailyInput(String(budgets.dailyLimit));
    setMonthlyInput(String(budgets.monthlyLimit));
    const next = {} as Record<ExpenseCategory, string>;
    for (const c of EXPENSE_CATEGORIES) {
      const val = budgets.categoryLimits[c.value];
      next[c.value] = val ? String(val) : "";
    }
    setCategoryInputs(next);
  }, [budgets]);

  const allocatedTotal = EXPENSE_CATEGORIES.reduce((sum, c) => {
    const n = Number(categoryInputs[c.value]);
    return sum + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const daily = Number(dailyInput);
    const monthly = Number(monthlyInput);

    if (!Number.isFinite(daily) || daily <= 0) {
      setFormError("Daily budget must be greater than ₹0.");
      return;
    }
    if (!Number.isFinite(monthly) || monthly <= 0) {
      setFormError("Monthly budget must be greater than ₹0.");
      return;
    }
    if (daily > monthly) {
      setFormError("Daily budget cannot be larger than your monthly budget.");
      return;
    }

    const nextCategoryLimits: Partial<Record<ExpenseCategory, number>> = {};
    for (const c of EXPENSE_CATEGORIES) {
      const raw = categoryInputs[c.value].trim();
      if (!raw) continue;
      const num = Number(raw);
      if (!Number.isFinite(num) || num <= 0) {
        setFormError(`Target for ${c.label} must be a positive number or left blank.`);
        return;
      }
      nextCategoryLimits[c.value] = Math.round(num * 100) / 100;
    }

    setFormError(null);
    onSaveBudgets({
      dailyLimit: Math.round(daily * 100) / 100,
      monthlyLimit: Math.round(monthly * 100) / 100,
      categoryLimits: nextCategoryLimits,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const dailyActualOver = summary.todayExpenses > budgets.dailyLimit;
  const dailyForecastOver =
    forecast.isReliable &&
    forecast.dailyEstimate !== null &&
    forecast.dailyEstimate > budgets.dailyLimit;

  const monthlyActualOver = summary.totalExpenses > budgets.monthlyLimit;
  const monthlyForecastOver =
    forecast.isReliable &&
    forecast.monthlyEstimate !== null &&
    forecast.monthlyEstimate > budgets.monthlyLimit;

  const forecastMonthlyRemaining =
    forecast.isReliable && forecast.monthlyEstimate !== null
      ? budgets.monthlyLimit - forecast.monthlyEstimate
      : null;

  const comparisonChartData = [
    {
      name: "Monthly (₹)",
      Budget: budgets.monthlyLimit,
      Actual: summary.totalExpenses,
      Forecast:
        forecast.isReliable && forecast.monthlyEstimate !== null ? forecast.monthlyEstimate : 0,
    },
    {
      name: "Weekly equiv. (₹)",
      Budget: Number(((budgets.monthlyLimit / summary.daysInMonth) * 7).toFixed(2)),
      Actual: Number((summary.averageDailyExpense * 7).toFixed(2)),
      Forecast:
        forecast.isReliable && forecast.weeklyEstimate !== null ? forecast.weeklyEstimate : 0,
    },
  ];

  const categoryRows = EXPENSE_CATEGORIES.map((c) => {
    const actual = summary.categoryBreakdown.find((b) => b.category === c.value)?.amount ?? 0;
    const catEst = forecast.categoryEstimates.find((e) => e.category === c.value);
    const limit = budgets.categoryLimits[c.value] ?? 0;
    const pct = limit > 0 ? (actual / limit) * 100 : 0;
    return {
      category: c.value,
      label: c.label,
      color: c.color,
      actual,
      limit,
      pct,
      estimated: catEst?.reliable ? catEst.estimatedMonthly : null,
    };
  }).filter((row) => row.actual > 0 || row.limit > 0);

  const gridStroke = isDark ? "rgba(148,163,184,0.14)" : "rgba(148,163,184,0.28)";
  const axisTick = isDark ? "#94a3b8" : "#64748b";

  return (
    <div className="space-y-5">
      {/* Accessible Spending Limit Alert Banner */}
      {(monthlyActualOver || monthlyForecastOver || dailyActualOver || dailyForecastOver) && (
        <div
          role="alert"
          className={`glass-panel rounded-[22px] px-5 py-4 ${
            monthlyActualOver || dailyActualOver
              ? "border-rose-300/80 dark:border-rose-500/40"
              : "border-amber-300/80 dark:border-amber-500/40"
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white ${
                monthlyActualOver || dailyActualOver ? "bg-rose-500" : "bg-amber-500"
              }`}
            >
              {monthlyActualOver || dailyActualOver ? (
                <AlertOctagon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <div className="space-y-1 text-sm text-slate-800 dark:text-slate-200">
              <p className="font-bold text-slate-950 dark:text-white">
                {monthlyActualOver
                  ? "Monthly spending has exceeded your budget"
                  : monthlyForecastOver
                  ? "Forecast warning: Monthly spending is projected to exceed your budget"
                  : dailyActualOver
                  ? "Today's spending has exceeded your daily budget"
                  : "Forecast warning: Estimated daily pace exceeds your daily budget"}
              </p>
              <ul className="list-disc space-y-0.5 pl-4 text-xs sm:text-sm">
                {monthlyActualOver && (
                  <li>
                    Actual {summary.monthLabel} spending is{" "}
                    <strong className="font-mono tabular-nums">
                      {formatCurrency(summary.totalExpenses)}
                    </strong>{" "}
                    —{" "}
                    <strong className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      {formatCurrency(summary.totalExpenses - budgets.monthlyLimit)}
                    </strong>{" "}
                    over your {formatCurrency(budgets.monthlyLimit)} limit.
                  </li>
                )}
                {monthlyForecastOver && forecast.monthlyEstimate !== null && (
                  <li>
                    Estimated month-end spending is{" "}
                    <strong className="font-mono tabular-nums">
                      {formatCurrency(forecast.monthlyEstimate)}
                    </strong>{" "}
                    — about{" "}
                    <strong className="font-mono tabular-nums">
                      {formatCurrency(forecast.monthlyEstimate - budgets.monthlyLimit)}
                    </strong>{" "}
                    above budget (estimate only).
                  </li>
                )}
                {dailyActualOver && (
                  <li>
                    Today&apos;s recorded expenses ({formatCurrency(summary.todayExpenses)}) are{" "}
                    {formatCurrency(summary.todayExpenses - budgets.dailyLimit)} above your{" "}
                    {formatCurrency(budgets.dailyLimit)} daily cap.
                  </li>
                )}
                {dailyForecastOver && forecast.dailyEstimate !== null && (
                  <li>
                    Your estimated variable daily pace ({formatCurrency(forecast.dailyEstimate)}
                    /day) is above your {formatCurrency(budgets.dailyLimit)} daily cap.
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Top Holographic Monthly Budget Runway Hero */}
      <section className="holo-card-base holo-card-2 rounded-[26px] p-6 text-white sm:p-7">
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold text-white/85">
              Monthly budget runway · {summary.monthLabel}
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-white sm:text-4xl">
              {monthlyActualOver ? (
                <>
                  <AnimatedCurrency value={Math.abs(summary.monthlyBudgetRemaining)} />{" "}
                  <span className="font-sans text-lg font-medium text-rose-200">over limit</span>
                </>
              ) : (
                <>
                  <AnimatedCurrency value={summary.monthlyBudgetRemaining} />{" "}
                  <span className="font-sans text-lg font-medium text-white/80">remaining</span>
                </>
              )}
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-xs">
            {monthlyActualOver ? (
              <>
                <AlertOctagon className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                <span>Over monthly budget</span>
              </>
            ) : monthlyForecastOver ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                <span>Forecast exceeds limit</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>On track</span>
              </>
            )}
          </span>
        </div>

        <div className="relative z-10 mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-white/90">
            <span>
              Spent {formatCurrency(summary.totalExpenses)} of {formatCurrency(budgets.monthlyLimit)}
            </span>
            <span className="font-mono tabular-nums">
              {Math.round(summary.monthlyBudgetPercentUsed)}% used · {summary.daysRemaining}{" "}
              {summary.daysRemaining === 1 ? "day" : "days"} left
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/25">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                monthlyActualOver
                  ? "bg-rose-400"
                  : summary.monthlyBudgetPercentUsed >= budgetAlertThreshold
                  ? "bg-amber-300"
                  : "bg-white"
              }`}
              style={{ width: `${Math.min(100, summary.monthlyBudgetPercentUsed)}%` }}
            />
          </div>
        </div>

        <div className="relative z-10 mt-6 grid grid-cols-1 gap-4 border-t border-white/20 pt-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-white/80">Safe daily average remaining</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white">
              {formatCurrency(summary.safeDailySpendRemaining)}/day
            </p>
          </div>
          <div>
            <p className="text-xs text-white/80">Estimated month-end spend</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white">
              {forecast.isReliable && forecast.monthlyEstimate !== null
                ? formatCurrency(forecast.monthlyEstimate)
                : "Needs more history"}
            </p>
          </div>
          <div>
            <p className="text-xs text-white/80">Projected month-end balance</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white">
              {forecastMonthlyRemaining === null
                ? "—"
                : forecastMonthlyRemaining < 0
                ? `-${formatCurrency(Math.abs(forecastMonthlyRemaining))} (est. over)`
                : `${formatCurrency(forecastMonthlyRemaining)} (est. left)`}
            </p>
          </div>
        </div>
      </section>

      {/* Main 12-Col Allocation Planner + Visual Trackers */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Budget & Category Allocation Form */}
        <form
          onSubmit={handleSave}
          className="glass-panel rounded-[24px] p-6 lg:col-span-5"
          noValidate
        >
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
            Budget Allocation
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Configure daily cap, monthly spending limit, and category targets in INR.
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-300 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Budget settings saved cleanly.</span>
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="budget-daily"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Daily Budget (₹)
              </label>
              <input
                id="budget-daily"
                type="number"
                step="50"
                min="1"
                value={dailyInput}
                onChange={(e) => setDailyInput(e.target.value)}
                className="glass-input mt-1.5 w-full rounded-2xl px-3.5 py-2 font-mono text-sm font-semibold tabular-nums text-slate-950 outline-none dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="budget-monthly"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Monthly Budget (₹)
              </label>
              <input
                id="budget-monthly"
                type="number"
                step="500"
                min="1"
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                className="glass-input mt-1.5 w-full rounded-2xl px-3.5 py-2 font-mono text-sm font-semibold tabular-nums text-slate-950 outline-none dark:text-white"
              />
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200/70 pt-5 dark:border-white/10">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Category-wise Allocation (₹)
              </p>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">
                Allocated: {formatCurrency(allocatedTotal)}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {EXPENSE_CATEGORIES.map((c) => (
                <div key={c.value}>
                  <label
                    htmlFor={`cat-budget-${c.value}`}
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    <CategoryIcon category={c.value} className="h-3.5 w-3.5 text-indigo-500" />
                    <span>{c.label}</span>
                  </label>
                  <input
                    id={`cat-budget-${c.value}`}
                    type="number"
                    step="100"
                    min="1"
                    placeholder="No limit"
                    value={categoryInputs[c.value]}
                    onChange={(e) =>
                      setCategoryInputs((prev) => ({
                        ...prev,
                        [c.value]: e.target.value,
                      }))
                    }
                    className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 font-mono text-xs tabular-nums text-slate-950 outline-none dark:text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              Save Budgets
            </button>
          </div>
        </form>

        {/* Right: Daily Cap + Budget Comparison Chart + Category Progress Bars */}
        <div className="space-y-6 lg:col-span-7">
          <div className="glass-panel rounded-[24px] p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  Daily Spending Cap
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Today&apos;s spend vs. daily budget &amp; variable daily pace estimate
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  dailyActualOver
                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    : dailyForecastOver
                    ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {dailyActualOver
                  ? "Over today's limit"
                  : dailyForecastOver
                  ? "Pace above cap"
                  : "Within daily limit"}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="glass-row rounded-2xl p-3.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Daily budget</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-950 dark:text-white">
                  {formatCurrency(budgets.dailyLimit)}
                </p>
              </div>
              <div className="glass-row rounded-2xl p-3.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Spent today</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-950 dark:text-white">
                  {formatCurrency(summary.todayExpenses)}
                </p>
              </div>
              <div className="glass-row rounded-2xl p-3.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Variable pace</p>
                <p
                  className={`mt-1 font-mono text-base font-bold tabular-nums ${
                    dailyForecastOver
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-slate-950 dark:text-white"
                  }`}
                >
                  {forecast.isReliable && forecast.dailyEstimate !== null
                    ? formatCurrency(forecast.dailyEstimate)
                    : "—"}
                </p>
              </div>
            </div>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  dailyActualOver
                    ? "bg-rose-500"
                    : summary.dailyBudgetPercentUsed >= budgetAlertThreshold
                    ? "bg-amber-500"
                    : "bg-gradient-to-r from-[#4F46E5] to-[#06B6D4]"
                }`}
                style={{ width: `${Math.min(100, summary.dailyBudgetPercentUsed)}%` }}
              />
            </div>
          </div>

          <div className="glass-panel rounded-[24px] p-6">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Budget vs. Actual vs. Forecast
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Side-by-side INR comparison (forecasts are estimates only)
            </p>

            <div className="mt-5 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonChartData}
                  margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="name"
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
                    contentStyle={{
                      backgroundColor: "#141736",
                      border: "1px solid rgba(165,180,252,0.3)",
                      borderRadius: "14px",
                      color: "#f8fafc",
                      fontSize: "12px",
                    }}
                    itemStyle={{ color: "#f8fafc" }}
                    labelStyle={{ color: "#a5b4fc", marginBottom: "4px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="Budget" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  <Bar dataKey="Actual" fill="#4F46E5" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  {forecast.isReliable && (
                    <Bar
                      dataKey="Forecast"
                      name="Forecast (est.)"
                      fill="#06B6D4"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={42}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>

            {categoryRows.length > 0 && (
              <div className="mt-6 border-t border-slate-200/70 pt-5 dark:border-white/10">
                <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white">
                  Category Budget Progress
                </h3>
                <div className="mt-4 space-y-3.5">
                  {categoryRows.map((row) => {
                    const actualOver = row.limit > 0 && row.actual > row.limit;
                    const approaching =
                      !actualOver && row.limit > 0 && row.pct >= budgetAlertThreshold;
                    const estOver =
                      row.limit > 0 && row.estimated !== null && row.estimated > row.limit;
                    return (
                      <div key={row.category} className="glass-row rounded-2xl p-3.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className="flex h-6 w-6 items-center justify-center rounded-full"
                              style={{ backgroundColor: `${row.color}20`, color: row.color }}
                            >
                              <CategoryIcon category={row.category} className="h-3.5 w-3.5" />
                            </span>
                            <span className="font-semibold text-slate-950 dark:text-white">
                              {row.label}
                            </span>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            {row.limit === 0 ? (
                              <span className="text-slate-500 dark:text-slate-400">No target set</span>
                            ) : actualOver ? (
                              <span className="font-bold text-rose-600 dark:text-rose-400">
                                Over limit ({Math.round(row.pct)}%)
                              </span>
                            ) : estOver ? (
                              <span className="font-semibold text-amber-700 dark:text-amber-300">
                                Projected over ({formatCurrency(row.estimated ?? 0)} est.)
                              </span>
                            ) : approaching ? (
                              <span className="font-semibold text-amber-700 dark:text-amber-300">
                                Near limit ({Math.round(row.pct)}%)
                              </span>
                            ) : (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                On track ({Math.round(row.pct)}%)
                              </span>
                            )}
                          </div>
                          <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                            {formatCurrency(row.actual)}
                            {row.limit > 0 && (
                              <span className="text-slate-400"> / {formatCurrency(row.limit)}</span>
                            )}
                          </span>
                        </div>
                        {row.limit > 0 && (
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                actualOver
                                  ? "bg-rose-500"
                                  : approaching || estOver
                                  ? "bg-amber-500"
                                  : "bg-gradient-to-r from-[#4F46E5] to-[#06B6D4]"
                              }`}
                              style={{ width: `${Math.min(100, row.pct)}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {!forecast.isReliable && (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Forecast comparisons unlock once you record at least 5 expense entries across 3+
                days.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
