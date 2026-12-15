import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  Printer,
  Sparkles,
  TrendingUp,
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
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  type BudgetConfig,
  type FinancialHealthScore,
  type ForecastResult,
  type MonthlyHistoryPoint,
  type MonthlySummary,
  type SavingsSuggestion,
  type SpendingInsight,
  type Transaction,
} from "../types/finance";
import {
  formatCompactCurrency,
  formatCurrency,
  formatMonthKeyLabel,
  formatShortDate,
} from "../lib/analytics";
import { CategoryIcon } from "./CategoryIcon";

interface ReportsViewProps {
  transactions: Transaction[];
  budgets: BudgetConfig;
  summary: MonthlySummary;
  forecast: ForecastResult;
  healthScore: FinancialHealthScore;
  monthlyHistory: MonthlyHistoryPoint[];
  insights: SpendingInsight[];
  suggestions: SavingsSuggestion[];
  isDark: boolean;
}

export function ReportsView({
  transactions,
  budgets,
  summary,
  forecast,
  healthScore,
  monthlyHistory,
  insights,
  suggestions,
  isDark,
}: ReportsViewProps) {
  const availableMonths = useMemo(() => {
    const set = new Set<string>([summary.monthKey]);
    for (const t of transactions) set.add(t.date.slice(0, 7));
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [transactions, summary.monthKey]);

  const [selectedMonth, setSelectedMonth] = useState<string>(summary.monthKey);

  const reportData = useMemo(() => {
    const monthTx = transactions.filter((t) => t.date.startsWith(selectedMonth));
    const income = monthTx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const expenses = monthTx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    const netSavings = income - expenses;
    const savingsRate = income > 0 ? (netSavings / income) * 100 : null;
    const expenseItems = monthTx.filter((t) => t.type === "expense");

    const categories = EXPENSE_CATEGORIES.map((c) => {
      const items = expenseItems.filter((t) => t.category === c.value);
      const amount = items.reduce((s, t) => s + t.amount, 0);
      return {
        category: c.value,
        label: c.label,
        color: c.color,
        amount,
        count: items.length,
        share: expenses > 0 ? (amount / expenses) * 100 : 0,
        limit: budgets.categoryLimits[c.value] ?? null,
      };
    })
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const topExpenses = [...expenseItems].sort((a, b) => b.amount - a.amount).slice(0, 5);
    const budgetVariance = budgets.monthlyLimit - expenses;
    const isCurrentMonth = selectedMonth === summary.monthKey;

    return {
      monthLabel: formatMonthKeyLabel(selectedMonth),
      txCount: monthTx.length,
      income,
      expenses,
      netSavings,
      savingsRate,
      categories,
      topExpenses,
      budgetVariance,
      isCurrentMonth,
    };
  }, [transactions, selectedMonth, budgets, summary.monthKey]);

  const handleExportReportCsv = () => {
    const rows: string[][] = [
      ["SmartSpend AI Monthly Financial Report", reportData.monthLabel],
      ["Total Income (INR)", reportData.income.toFixed(2)],
      ["Total Expenses (INR)", reportData.expenses.toFixed(2)],
      ["Net Savings (INR)", reportData.netSavings.toFixed(2)],
      [
        "Savings Rate (%)",
        reportData.savingsRate !== null ? reportData.savingsRate.toFixed(1) : "N/A",
      ],
      ["Monthly Budget (INR)", budgets.monthlyLimit.toFixed(2)],
      ["Budget Remaining / Variance (INR)", reportData.budgetVariance.toFixed(2)],
      [],
      ["Category", "Transactions", "Amount (INR)", "Share (%)", "Budget Target (INR)"],
      ...reportData.categories.map((c) => [
        c.label,
        String(c.count),
        c.amount.toFixed(2),
        c.share.toFixed(1),
        c.limit !== null ? c.limit.toFixed(2) : "",
      ]),
    ];

    const csv = rows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartspend-report-${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const gridStroke = isDark ? "rgba(148,163,184,0.14)" : "rgba(148,163,184,0.28)";
  const axisTick = isDark ? "#94a3b8" : "#64748b";

  return (
    <div className="space-y-5">
      {/* Top Frosted Report Toolbar */}
      <div className="no-print glass-panel flex flex-col justify-between gap-3 rounded-[24px] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <label
            htmlFor="report-month-select"
            className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap"
          >
            Report Period
          </label>
          <select
            id="report-month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="glass-input rounded-full px-4 py-2 font-mono text-xs font-semibold text-slate-950 outline-none dark:text-white"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthKeyLabel(m)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportReportCsv}
            className="glass-row inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-slate-800 transition-all hover:text-indigo-700 dark:text-slate-100 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Report CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Glowing Dark Prism Executive Report Hero */}
      <div className="holo-dark-prism-wrap">
        <section className="holo-dark-prism p-6 text-white sm:p-7">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2 text-cyan-300">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">AI-Generated Monthly Financial Report</span>
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-white">
                {reportData.monthLabel} Executive Summary
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
                {reportData.txCount === 0
                  ? `No transactions were recorded in ${reportData.monthLabel}. Add income or expense entries to populate this monthly report.`
                  : `Across ${reportData.txCount} recorded entries in ${reportData.monthLabel}, you earned ${formatCurrency(
                      reportData.income
                    )} and spent ${formatCurrency(reportData.expenses)}, resulting in ${formatCurrency(
                      reportData.netSavings,
                      reportData.netSavings > 0
                    )} net savings${
                      reportData.savingsRate !== null
                        ? ` (${reportData.savingsRate.toFixed(1)}% savings rate)`
                        : ""
                    }. ${
                      reportData.categories[0]
                        ? `${reportData.categories[0].label} was your largest spending category at ${formatCurrency(
                            reportData.categories[0].amount
                          )} (${Math.round(reportData.categories[0].share)}% of expenses).`
                        : ""
                    }`}
              </p>
            </div>
            {reportData.isCurrentMonth && healthScore.hasData && healthScore.score !== null && (
              <div className="shrink-0 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-right backdrop-blur-md">
                <p className="text-[11px] text-slate-300">Financial Health</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-cyan-300">
                  {healthScore.score}/100
                </p>
                <p className="text-[11px] text-slate-200">{healthScore.grade}</p>
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/12 pt-5 sm:grid-cols-4">
            <div>
              <p className="text-xs text-slate-300">Income</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-cyan-300">
                {formatCurrency(reportData.income)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-300">Expenses</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white">
                {formatCurrency(reportData.expenses)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-300">Net Savings</p>
              <p
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  reportData.netSavings >= 0 ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {formatCurrency(reportData.netSavings, reportData.netSavings > 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-300">Budget Variance</p>
              <p
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  reportData.budgetVariance >= 0 ? "text-cyan-300" : "text-amber-300"
                }`}
              >
                {reportData.budgetVariance >= 0
                  ? `${formatCurrency(reportData.budgetVariance)} under`
                  : `${formatCurrency(Math.abs(reportData.budgetVariance))} over`}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Multi-Month Comparison Chart + Category Statement */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="glass-panel rounded-[24px] p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Multi-Month Cashflow Comparison
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Recorded Income vs. Expenses across available ledger months
          </p>

          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyHistory} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
                <Bar dataKey="income" name="Income" fill="#06B6D4" radius={[6, 6, 0, 0]} maxBarSize={38} />
                <Bar dataKey="expenses" name="Expenses" fill="#4F46E5" radius={[6, 6, 0, 0]} maxBarSize={38} />
                <Bar dataKey="savings" name="Savings" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Category Statement Table */}
        <section className="glass-panel rounded-[24px] p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-600/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Category Breakdown Statement
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Expense distribution for {reportData.monthLabel}
          </p>

          {reportData.categories.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              No categorized expenses recorded for this month.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-slate-500 dark:border-white/10 dark:text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Category</th>
                    <th className="py-2 px-3 text-right font-semibold">Entries</th>
                    <th className="py-2 px-3 text-right font-semibold">Total</th>
                    <th className="py-2 pl-3 text-right font-semibold">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/8">
                  {reportData.categories.map((cat) => (
                    <tr key={cat.category} className="hover:bg-white/55 dark:hover:bg-white/5">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2 font-semibold text-slate-950 dark:text-white">
                          <CategoryIcon category={cat.category} className="h-3.5 w-3.5 text-indigo-500" />
                          <span>{cat.label}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {cat.count}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-950 dark:text-white">
                        {formatCurrency(cat.amount)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {Math.round(cat.share)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Largest Transactions & AI Action Plan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="glass-panel rounded-[24px] p-6">
          <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
            Largest Expenses ({reportData.monthLabel})
          </h3>
          {reportData.topExpenses.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              No expenses logged in this period.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {reportData.topExpenses.map((tx) => (
                <div
                  key={tx.id}
                  className="glass-row flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-950 dark:text-white">
                      {tx.description}
                    </p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {CATEGORY_LABELS[tx.category]} · {formatShortDate(tx.date)}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono font-bold tabular-nums text-slate-950 dark:text-white">
                    {formatCurrency(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="glass-panel rounded-[24px] p-6">
          <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
            AI Recommendations &amp; Forward Outlook
          </h3>
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {forecast.isReliable && forecast.monthlyEstimate !== null && (
              <div className="glass-row rounded-2xl p-3.5">
                <strong className="font-bold text-slate-950 dark:text-white">
                  Projected pace:
                </strong>{" "}
                Estimated month-end spending stands at {formatCurrency(forecast.monthlyEstimate)}{" "}
                (estimate only, not guaranteed).
              </div>
            )}
            {insights.slice(0, 2).map((ins) => (
              <div key={ins.id} className="glass-row flex items-start gap-2.5 rounded-2xl p-3.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-semibold text-slate-950 dark:text-white">
                    {ins.title}:
                  </strong>{" "}
                  {ins.detail}
                </span>
              </div>
            ))}
            {suggestions.slice(0, 2).map((s) => (
              <div key={s.id} className="glass-row flex items-start gap-2.5 rounded-2xl p-3.5">
                <Sparkles
                  className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-semibold text-slate-950 dark:text-white">{s.title}:</strong>{" "}
                  {s.actionStep}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
