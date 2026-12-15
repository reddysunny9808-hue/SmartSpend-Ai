import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  type AppNotification,
  type BudgetConfig,
  type CategoryBreakdownItem,
  type CategoryForecastItem,
  type DailySeriesPoint,
  type ExpenseCategory,
  type FinancialHealthFactor,
  type FinancialHealthScore,
  type ForecastResult,
  type MonthlyHistoryPoint,
  type MonthlySummary,
  type SavingsSuggestion,
  type SpendingInsight,
  type Transaction,
  type WeeklySeriesPoint,
} from "../types/finance";
import { toLocalIsoDate } from "./demoData";

export function formatCurrency(value: number, showSign = false): string {
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  if (value < 0) return `-${formatted}`;
  if (showSign && value > 0) return `+${formatted}`;
  return formatted;
}

export function formatCompactCurrency(value: number): string {
  if (Math.abs(value) >= 100000) {
    return `₹${(value / 100000).toFixed(1)}L`;
  }
  if (Math.abs(value) >= 1000) {
    return `₹${(value / 1000).toFixed(1)}k`;
  }
  return `₹${Math.round(value)}`;
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatShortDate(iso: string): string {
  const d = parseLocalDate(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function getMonthLabel(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function formatMonthKeyLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function daysBetween(a: Date, b: Date): number {
  const msPerDay = 86_400_000;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / msPerDay);
}

export function computeExpenseForecast(
  transactions: Transaction[],
  referenceDate: Date = new Date()
): ForecastResult {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const monthKey = getMonthKey(today);
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const currentDay = today.getDate();
  const daysRemaining = Math.max(0, daysInMonth - currentDay);

  const nextDay = new Date(
    today.getFullYear(),
    today.getMonth(),
    Math.min(daysInMonth, currentDay + 1)
  );
  const endOfMonth = new Date(today.getFullYear(), today.getMonth(), daysInMonth);
  const forecastPeriodLabel =
    daysRemaining > 0
      ? `${nextDay.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${endOfMonth.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : `Next 30 days from ${today.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  const recentExpenses = transactions.filter((t) => {
    if (t.type !== "expense") return false;
    const txDate = parseLocalDate(t.date);
    const diff = daysBetween(txDate, today);
    return diff >= 0 && diff <= 60;
  });

  const distinctDays = new Set(recentExpenses.map((t) => t.date)).size;
  const currentMonthExpenses = recentExpenses.filter((t) => t.date.startsWith(monthKey));

  // Strict reliability gate: do NOT invent forecasts with sparse history.
  if (recentExpenses.length < 5 || distinctDays < 3) {
    const missingEntries = Math.max(0, 5 - recentExpenses.length);
    const missingDays = Math.max(0, 3 - distinctDays);
    return {
      isReliable: false,
      confidenceLevel: "insufficient",
      insufficientReason:
        recentExpenses.length === 0
          ? "No expense transactions have been recorded in the last 60 days."
          : `Only ${recentExpenses.length} expense ${recentExpenses.length === 1 ? "entry" : "entries"} across ${distinctDays} ${distinctDays === 1 ? "day" : "days"} found in the last 60 days. A reliable estimate requires at least 5 expense entries spread over 3 or more days.`,
      recommendedDataSteps: [
        ...(missingEntries > 0
          ? [
              `Add at least ${missingEntries} more recent expense ${missingEntries === 1 ? "transaction" : "transactions"} (groceries, transit, bills, or dining).`,
            ]
          : []),
        ...(missingDays > 0
          ? [
              `Record expenses across at least ${missingDays} more distinct ${missingDays === 1 ? "day" : "days"} so daily spending pace can be separated from one-off purchases.`,
            ]
          : []),
        "Include recurring monthly bills (like rent, phone, or internet) so monthly projections reflect fixed costs.",
      ],
      basisDays: distinctDays,
      basisExpenseCount: recentExpenses.length,
      forecastPeriodLabel,
      dailyEstimate: null,
      weeklyEstimate: null,
      monthlyEstimate: null,
      remainingMonthProjectedSpend: null,
      drivers: [],
      categoryEstimates: EXPENSE_CATEGORIES.map((c) => {
        const catMonth = currentMonthExpenses
          .filter((t) => t.category === c.value)
          .reduce((sum, t) => sum + t.amount, 0);
        const catCount = recentExpenses.filter((t) => t.category === c.value).length;
        return {
          category: c.value,
          label: c.label,
          actualThisMonth: catMonth,
          estimatedMonthly: null,
          transactionCount: catCount,
          reliable: false,
          note: "Needs more history",
        };
      }),
    };
  }

  // Separate fixed bills ("bills" category) from variable daily spending so rent doesn't inflate daily pace.
  const variableRecent = recentExpenses.filter((t) => t.category !== "bills");
  const oldestDate = recentExpenses.reduce((min, t) => {
    const d = parseLocalDate(t.date);
    return d < min ? d : min;
  }, today);
  const totalSpanDays = Math.max(7, Math.min(60, daysBetween(oldestDate, today) + 1));

  // Weighted daily pace: last 14 days (65%) + earlier window (35%) if available.
  const last14 = variableRecent.filter((t) => daysBetween(parseLocalDate(t.date), today) < 14);
  const older = variableRecent.filter((t) => daysBetween(parseLocalDate(t.date), today) >= 14);

  const recentWindowDays = Math.min(14, totalSpanDays);
  const recentDailyAvg =
    last14.reduce((s, t) => s + t.amount, 0) / Math.max(1, recentWindowDays);

  let weightedVariableDaily = recentDailyAvg;
  if (older.length >= 2 && totalSpanDays > 14) {
    const olderWindowDays = totalSpanDays - 14;
    const olderDailyAvg = older.reduce((s, t) => s + t.amount, 0) / Math.max(1, olderWindowDays);
    weightedVariableDaily = recentDailyAvg * 0.65 + olderDailyAvg * 0.35;
  }

  // Fixed monthly bills estimation: compare current month bills vs previous month bills.
  const currentMonthBills = currentMonthExpenses
    .filter((t) => t.category === "bills")
    .reduce((s, t) => s + t.amount, 0);

  const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevMonthKey = getMonthKey(prevMonthDate);
  const prevMonthBills = transactions
    .filter((t) => t.type === "expense" && t.category === "bills" && t.date.startsWith(prevMonthKey))
    .reduce((s, t) => s + t.amount, 0);

  const expectedAdditionalBills =
    prevMonthBills > currentMonthBills && daysRemaining > 0
      ? Math.max(0, prevMonthBills - currentMonthBills)
      : 0;

  const actualMtdTotal = currentMonthExpenses.reduce((s, t) => s + t.amount, 0);
  const remainingVariableProjected = weightedVariableDaily * daysRemaining;
  const remainingMonthProjectedSpend = remainingVariableProjected + expectedAdditionalBills;
  const monthlyEstimate = actualMtdTotal + remainingMonthProjectedSpend;

  const dailyEstimate = Number(weightedVariableDaily.toFixed(2));
  const weeklyEstimate = Number((weightedVariableDaily * 7).toFixed(2));

  const confidenceLevel: ForecastResult["confidenceLevel"] =
    recentExpenses.length >= 14 && distinctDays >= 8
      ? "solid"
      : recentExpenses.length >= 8 && distinctDays >= 5
      ? "moderate"
      : "low";

  const categoryEstimates: CategoryForecastItem[] = EXPENSE_CATEGORIES.map((c) => {
    const catRecent = recentExpenses.filter((t) => t.category === c.value);
    const catThisMonth = currentMonthExpenses
      .filter((t) => t.category === c.value)
      .reduce((s, t) => s + t.amount, 0);

    if (catRecent.length < 2) {
      return {
        category: c.value,
        label: c.label,
        actualThisMonth: catThisMonth,
        estimatedMonthly: null,
        transactionCount: catRecent.length,
        reliable: false,
        note:
          catRecent.length === 0
            ? "No recent entries"
            : "Add at least 1 more entry to estimate this category",
      };
    }

    if (c.value === "bills") {
      const est = Math.max(catThisMonth, prevMonthBills);
      return {
        category: c.value,
        label: c.label,
        actualThisMonth: catThisMonth,
        estimatedMonthly: Number(est.toFixed(2)),
        transactionCount: catRecent.length,
        reliable: true,
        note:
          expectedAdditionalBills > 0
            ? `Includes ${formatCurrency(expectedAdditionalBills)} expected recurring bills`
            : "Based on logged monthly bills",
      };
    }

    const catDaily = catRecent.reduce((s, t) => s + t.amount, 0) / Math.max(1, totalSpanDays);
    const estMonthly = catThisMonth + catDaily * daysRemaining;
    return {
      category: c.value,
      label: c.label,
      actualThisMonth: catThisMonth,
      estimatedMonthly: Number(estMonthly.toFixed(2)),
      transactionCount: catRecent.length,
      reliable: true,
      note: `~${formatCurrency(catDaily)}/day average across ${catRecent.length} entries`,
    };
  }).sort(
    (a, b) => (b.estimatedMonthly ?? b.actualThisMonth) - (a.estimatedMonthly ?? a.actualThisMonth)
  );

  const drivers: string[] = [];
  drivers.push(
    `Based on ${recentExpenses.length} expense entries across ${distinctDays} active days over the last ${totalSpanDays} days.`
  );
  const topVariableCats = categoryEstimates
    .filter((c) => c.category !== "bills" && c.reliable && (c.estimatedMonthly ?? 0) > 0)
    .slice(0, 2);
  if (topVariableCats.length > 0) {
    const names = topVariableCats
      .map((c) => `${c.label} (~${formatCurrency(c.estimatedMonthly ?? 0)}/mo)`)
      .join(" and ");
    drivers.push(`Top variable spending drivers are ${names}.`);
  }
  if (currentMonthBills > 0) {
    drivers.push(
      `Fixed Bills (${formatCurrency(currentMonthBills)} logged this month) are treated separately from your ${formatCurrency(dailyEstimate)}/day variable pace.`
    );
  }
  if (older.length >= 2 && totalSpanDays > 14) {
    const olderDailyAvg =
      older.reduce((s, t) => s + t.amount, 0) / Math.max(1, totalSpanDays - 14);
    if (olderDailyAvg > 0) {
      const pctChange = ((recentDailyAvg - olderDailyAvg) / olderDailyAvg) * 100;
      if (pctChange >= 12) {
        drivers.push(
          `Your last 14 days of variable spending ran ${Math.round(pctChange)}% higher than the prior period, pulling the estimate up.`
        );
      } else if (pctChange <= -12) {
        drivers.push(
          `Your last 14 days of variable spending ran ${Math.round(Math.abs(pctChange))}% lower than the prior period, moderating the estimate.`
        );
      }
    }
  }

  return {
    isReliable: true,
    confidenceLevel,
    recommendedDataSteps: [],
    basisDays: distinctDays,
    basisExpenseCount: recentExpenses.length,
    forecastPeriodLabel,
    dailyEstimate,
    weeklyEstimate,
    monthlyEstimate: Number(monthlyEstimate.toFixed(2)),
    remainingMonthProjectedSpend: Number(remainingMonthProjectedSpend.toFixed(2)),
    drivers,
    categoryEstimates,
  };
}

export function computeMonthlySummary(
  transactions: Transaction[],
  budgets: BudgetConfig,
  forecast: ForecastResult,
  referenceDate: Date = new Date()
): MonthlySummary {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const todayIso = toLocalIsoDate(today);
  const monthKey = getMonthKey(today);
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const currentDayOfMonth = today.getDate();
  const daysRemaining = Math.max(0, daysInMonth - currentDayOfMonth);

  const allTimeIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const allTimeExpenses = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);
  const totalBalance = allTimeIncome - allTimeExpenses;

  const monthTx = transactions.filter((t) => t.date.startsWith(monthKey));
  const totalIncome = monthTx
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const monthExpenses = monthTx.filter((t) => t.type === "expense");
  const totalExpenses = monthExpenses.reduce((s, t) => s + t.amount, 0);
  const netSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (netSavings / totalIncome) * 100 : null;

  const todayExpenses = transactions
    .filter((t) => t.type === "expense" && t.date === todayIso)
    .reduce((s, t) => s + t.amount, 0);

  const monthlyBudgetRemaining = budgets.monthlyLimit - totalExpenses;
  const dailyBudgetRemaining = budgets.dailyLimit - todayExpenses;
  const monthlyBudgetPercentUsed =
    budgets.monthlyLimit > 0 ? (totalExpenses / budgets.monthlyLimit) * 100 : 0;
  const dailyBudgetPercentUsed =
    budgets.dailyLimit > 0 ? (todayExpenses / budgets.dailyLimit) * 100 : 0;

  const averageDailyExpense = totalExpenses / Math.max(1, currentDayOfMonth);
  const safeDailySpendRemaining =
    daysRemaining > 0
      ? Math.max(0, monthlyBudgetRemaining / daysRemaining)
      : Math.max(0, monthlyBudgetRemaining);

  const categoryBreakdown: CategoryBreakdownItem[] = EXPENSE_CATEGORIES.map((c) => {
    const items = monthExpenses.filter((t) => t.category === c.value);
    const amount = items.reduce((s, t) => s + t.amount, 0);
    return {
      category: c.value,
      label: c.label,
      amount: Number(amount.toFixed(2)),
      percentage: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
      count: items.length,
      color: c.color,
    };
  })
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const dailyTotals = new Map<number, number>();
  for (const tx of monthExpenses) {
    const d = parseLocalDate(tx.date).getDate();
    dailyTotals.set(d, (dailyTotals.get(d) ?? 0) + tx.amount);
  }

  const dailySeries: DailySeriesPoint[] = [];
  let runningActual = 0;
  const projectedDailyStep =
    forecast.isReliable && forecast.remainingMonthProjectedSpend !== null && daysRemaining > 0
      ? forecast.remainingMonthProjectedSpend / daysRemaining
      : null;

  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(today.getFullYear(), today.getMonth(), day);
    const iso = toLocalIsoDate(dateObj);
    const label = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const budgetPace = Number(((budgets.monthlyLimit / daysInMonth) * day).toFixed(2));

    if (day <= currentDayOfMonth) {
      const daySpend = Number((dailyTotals.get(day) ?? 0).toFixed(2));
      runningActual = Number((runningActual + daySpend).toFixed(2));
      dailySeries.push({
        day,
        date: iso,
        label,
        actualDaily: daySpend,
        cumulativeActual: runningActual,
        cumulativeForecast:
          day === currentDayOfMonth && projectedDailyStep !== null ? runningActual : null,
        budgetPace,
      });
    } else {
      const daysAhead = day - currentDayOfMonth;
      dailySeries.push({
        day,
        date: iso,
        label,
        actualDaily: null,
        cumulativeActual: null,
        cumulativeForecast:
          projectedDailyStep !== null
            ? Number((runningActual + projectedDailyStep * daysAhead).toFixed(2))
            : null,
        budgetPace,
      });
    }
  }

  const demoCount = transactions.filter((t) => t.isDemo).length;
  const userCount = transactions.length - demoCount;

  return {
    monthKey,
    monthLabel: getMonthLabel(today),
    daysInMonth,
    currentDayOfMonth,
    daysRemaining,
    totalBalance: Number(totalBalance.toFixed(2)),
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netSavings: Number(netSavings.toFixed(2)),
    savingsRate: savingsRate !== null ? Number(savingsRate.toFixed(1)) : null,
    todayExpenses: Number(todayExpenses.toFixed(2)),
    dailyBudgetRemaining: Number(dailyBudgetRemaining.toFixed(2)),
    monthlyBudgetRemaining: Number(monthlyBudgetRemaining.toFixed(2)),
    monthlyBudgetPercentUsed: Number(monthlyBudgetPercentUsed.toFixed(1)),
    dailyBudgetPercentUsed: Number(dailyBudgetPercentUsed.toFixed(1)),
    averageDailyExpense: Number(averageDailyExpense.toFixed(2)),
    safeDailySpendRemaining: Number(safeDailySpendRemaining.toFixed(2)),
    categoryBreakdown,
    dailySeries,
    demoCount,
    userCount,
  };
}

export function computeWeeklySeries(
  transactions: Transaction[],
  referenceDate: Date = new Date()
): WeeklySeriesPoint[] {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const buckets: Array<{ label: string; startDaysAgo: number; endDaysAgo: number }> = [
    { label: "5w ago", startDaysAgo: 41, endDaysAgo: 35 },
    { label: "4w ago", startDaysAgo: 34, endDaysAgo: 28 },
    { label: "3w ago", startDaysAgo: 27, endDaysAgo: 21 },
    { label: "2w ago", startDaysAgo: 20, endDaysAgo: 14 },
    { label: "Last wk", startDaysAgo: 13, endDaysAgo: 7 },
    { label: "This wk", startDaysAgo: 6, endDaysAgo: 0 },
  ];

  return buckets.map((b) => {
    let expenses = 0;
    let income = 0;
    for (const tx of transactions) {
      const diff = daysBetween(parseLocalDate(tx.date), today);
      if (diff >= b.endDaysAgo && diff <= b.startDaysAgo) {
        if (tx.type === "expense") expenses += tx.amount;
        else income += tx.amount;
      }
    }
    return {
      weekLabel: b.label,
      expenses: Number(expenses.toFixed(2)),
      income: Number(income.toFixed(2)),
    };
  });
}

export function computeMonthlyHistory(transactions: Transaction[]): MonthlyHistoryPoint[] {
  const map = new Map<string, { income: number; expenses: number }>();
  for (const tx of transactions) {
    const key = tx.date.slice(0, 7);
    const cur = map.get(key) ?? { income: 0, expenses: 0 };
    if (tx.type === "income") cur.income += tx.amount;
    else cur.expenses += tx.amount;
    map.set(key, cur);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => (a > b ? 1 : -1))
    .slice(-6)
    .map(([monthKey, val]) => {
      const [y, m] = monthKey.split("-").map(Number);
      const dateObj = new Date(y || 2026, (m || 1) - 1, 1);
      return {
        monthKey,
        monthLabel: dateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        shortLabel: dateObj.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        income: Number(val.income.toFixed(2)),
        expenses: Number(val.expenses.toFixed(2)),
        savings: Number((val.income - val.expenses).toFixed(2)),
      };
    });
}

export function computeFinancialHealthScore(
  transactions: Transaction[],
  budgets: BudgetConfig,
  summary: MonthlySummary,
  forecast: ForecastResult
): FinancialHealthScore {
  if (transactions.length === 0 || (summary.totalIncome === 0 && summary.totalExpenses === 0)) {
    return {
      hasData: false,
      score: null,
      grade: "—",
      summary: "Log income and expenses to compute a data-grounded financial health score.",
      factors: [],
    };
  }

  const factors: FinancialHealthFactor[] = [];

  // 1. Savings rate (0 - 35 points)
  let savingsPts = 16;
  if (summary.savingsRate !== null) {
    if (summary.savingsRate >= 30) {
      savingsPts = 35;
      factors.push({
        label: "Savings Rate",
        status: "strong",
        detail: `${summary.savingsRate}% of recorded monthly income saved`,
      });
    } else if (summary.savingsRate >= 15) {
      savingsPts = 26;
      factors.push({
        label: "Savings Rate",
        status: "moderate",
        detail: `${summary.savingsRate}% saved (target 20%+ for stronger buffer)`,
      });
    } else if (summary.savingsRate > 0) {
      savingsPts = 15;
      factors.push({
        label: "Savings Rate",
        status: "attention",
        detail: `${summary.savingsRate}% saved — limited monthly margin`,
      });
    } else {
      savingsPts = 4;
      factors.push({
        label: "Savings Rate",
        status: "attention",
        detail: "Expenses currently exceed recorded monthly income",
      });
    }
  } else {
    factors.push({
      label: "Savings Rate",
      status: "moderate",
      detail: "Add monthly income to calculate savings efficiency",
    });
  }

  // 2. Budget Adherence (0 - 30 points)
  let budgetPts = 24;
  const pctUsed = summary.monthlyBudgetPercentUsed;
  const expectedPacePct = (summary.currentDayOfMonth / Math.max(1, summary.daysInMonth)) * 100;
  if (pctUsed > 100) {
    budgetPts = 6;
    factors.push({
      label: "Budget Discipline",
      status: "attention",
      detail: `At ${Math.round(pctUsed)}% of your ${formatCurrency(budgets.monthlyLimit)} cap`,
    });
  } else if (pctUsed <= expectedPacePct + 12) {
    budgetPts = 30;
    factors.push({
      label: "Budget Discipline",
      status: "strong",
      detail: `${Math.round(pctUsed)}% used with ${summary.daysRemaining} days left`,
    });
  } else {
    budgetPts = 19;
    factors.push({
      label: "Budget Discipline",
      status: "moderate",
      detail: `${Math.round(pctUsed)}% used — pacing slightly ahead of calendar`,
    });
  }

  // 3. Forecast Trajectory (0 - 20 points)
  let forecastPts = 12;
  if (forecast.isReliable && forecast.monthlyEstimate !== null) {
    if (forecast.monthlyEstimate <= budgets.monthlyLimit * 0.95) {
      forecastPts = 20;
      factors.push({
        label: "Forecast Trajectory",
        status: "strong",
        detail: `Est. ${formatCurrency(forecast.monthlyEstimate)} finishes under budget`,
      });
    } else if (forecast.monthlyEstimate <= budgets.monthlyLimit) {
      forecastPts = 15;
      factors.push({
        label: "Forecast Trajectory",
        status: "moderate",
        detail: `Est. ${formatCurrency(forecast.monthlyEstimate)} is close to your limit`,
      });
    } else {
      forecastPts = 7;
      factors.push({
        label: "Forecast Trajectory",
        status: "attention",
        detail: `Projected ${formatCurrency(forecast.monthlyEstimate - budgets.monthlyLimit)} over monthly budget`,
      });
    }
  } else {
    factors.push({
      label: "Forecast Trajectory",
      status: "moderate",
      detail: "Add 5+ expenses across 3+ days to unlock trajectory scoring",
    });
  }

  // 4. Category Balance & Logging Coverage (0 - 15 points)
  const topCatPct = summary.categoryBreakdown[0]?.percentage ?? 0;
  let coveragePts = 12;
  if (forecast.basisExpenseCount >= 8 && topCatPct < 70) {
    coveragePts = 15;
    factors.push({
      label: "Ledger Coverage",
      status: "strong",
      detail: `${forecast.basisExpenseCount} recent expenses logged across ${summary.categoryBreakdown.length} categories`,
    });
  } else {
    coveragePts = 9;
    factors.push({
      label: "Ledger Coverage",
      status: "moderate",
      detail: `${summary.categoryBreakdown.length} active spending categories tracked`,
    });
  }

  const total = Math.max(0, Math.min(100, Math.round(savingsPts + budgetPts + forecastPts + coveragePts)));
  const grade =
    total >= 85 ? "Excellent" : total >= 70 ? "Strong" : total >= 55 ? "Fair" : "Needs Attention";
  const summaryText =
    total >= 85
      ? "Strong savings margin and disciplined budget pacing."
      : total >= 70
      ? "Healthy cashflow overall with minor opportunities to optimize."
      : total >= 55
      ? "Watch variable spending pace to stay inside your monthly target."
      : "Spending or projected pace is straining your current monthly budget.";

  return {
    hasData: true,
    score: total,
    grade,
    summary: summaryText,
    factors,
  };
}

export function computeNotifications(
  budgets: BudgetConfig,
  summary: MonthlySummary,
  forecast: ForecastResult,
  insights: SpendingInsight[],
  alertThreshold = 80
): AppNotification[] {
  const list: AppNotification[] = [];

  if (summary.totalExpenses > budgets.monthlyLimit) {
    list.push({
      id: "notif-monthly-over",
      severity: "danger",
      title: "Monthly budget exceeded",
      detail: `Spent ${formatCurrency(summary.totalExpenses)} against ${formatCurrency(budgets.monthlyLimit)} cap.`,
      targetTab: "budgets",
    });
  } else if (summary.monthlyBudgetPercentUsed >= alertThreshold) {
    list.push({
      id: "notif-monthly-near",
      severity: "warning",
      title: `Reached ${Math.round(summary.monthlyBudgetPercentUsed)}% of monthly budget`,
      detail: `${formatCurrency(summary.monthlyBudgetRemaining)} remaining for ${summary.daysRemaining} days.`,
      targetTab: "budgets",
    });
  }

  if (summary.todayExpenses > budgets.dailyLimit) {
    list.push({
      id: "notif-daily-over",
      severity: "danger",
      title: "Daily spending limit exceeded",
      detail: `Today's expenses (${formatCurrency(summary.todayExpenses)}) exceed ${formatCurrency(budgets.dailyLimit)}.`,
      targetTab: "budgets",
    });
  }

  if (
    forecast.isReliable &&
    forecast.monthlyEstimate !== null &&
    forecast.monthlyEstimate > budgets.monthlyLimit
  ) {
    list.push({
      id: "notif-forecast-over",
      severity: "warning",
      title: "Projected month-end overage",
      detail: `Estimated ${formatCurrency(forecast.monthlyEstimate)} (+${formatCurrency(forecast.monthlyEstimate - budgets.monthlyLimit)} est.).`,
      targetTab: "insights",
    });
  }

  for (const ins of insights.filter((i) => i.severity === "warning" && i.id.startsWith("surge-"))) {
    list.push({
      id: `notif-${ins.id}`,
      severity: "warning",
      title: ins.title,
      detail: ins.metricLabel,
      targetTab: "insights",
    });
  }

  for (const ins of insights.filter((i) => i.id.startsWith("unusual-"))) {
    list.push({
      id: `notif-${ins.id}`,
      severity: "info",
      title: ins.title,
      detail: ins.metricLabel,
      targetTab: "insights",
    });
  }

  return list.slice(0, 6);
}

export function computeInsightsAndSuggestions(
  transactions: Transaction[],
  budgets: BudgetConfig,
  summary: MonthlySummary,
  forecast: ForecastResult,
  referenceDate: Date = new Date()
): { insights: SpendingInsight[]; suggestions: SavingsSuggestion[] } {
  const insights: SpendingInsight[] = [];
  const suggestions: SavingsSuggestion[] = [];

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const currentMonthKey = getMonthKey(today);
  const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevMonthKey = getMonthKey(prevMonthDate);

  const currentExpenses = transactions.filter(
    (t) => t.type === "expense" && t.date.startsWith(currentMonthKey)
  );
  const prevExpenses = transactions.filter(
    (t) => t.type === "expense" && t.date.startsWith(prevMonthKey)
  );

  if (currentExpenses.length === 0) {
    return { insights, suggestions };
  }

  if (forecast.isReliable && forecast.monthlyEstimate !== null) {
    const overage = forecast.monthlyEstimate - budgets.monthlyLimit;
    if (overage > 0) {
      insights.push({
        id: "forecast-over-budget",
        severity: "warning",
        title: "Projected monthly spending exceeds your budget",
        detail: `At your recent pace, estimated month-end spending is ${formatCurrency(forecast.monthlyEstimate)}—about ${formatCurrency(overage)} above your ${formatCurrency(budgets.monthlyLimit)} monthly budget (estimate only).`,
        metricLabel: `+${formatCurrency(overage)} projected`,
      });
    } else {
      insights.push({
        id: "forecast-on-track",
        severity: "positive",
        title: "Estimated month-end spending is within budget",
        detail: `Your estimated month-end total of ${formatCurrency(forecast.monthlyEstimate)} leaves roughly ${formatCurrency(Math.abs(overage))} of headroom inside your ${formatCurrency(budgets.monthlyLimit)} monthly budget.`,
        metricLabel: `${formatCurrency(Math.abs(overage))} headroom`,
      });
    }
  }

  const monthProgress = Math.max(0.15, summary.currentDayOfMonth / summary.daysInMonth);
  for (const cat of EXPENSE_CATEGORIES) {
    if (cat.value === "bills") continue;
    const curTotal = currentExpenses
      .filter((t) => t.category === cat.value)
      .reduce((s, t) => s + t.amount, 0);
    const prevTotal = prevExpenses
      .filter((t) => t.category === cat.value)
      .reduce((s, t) => s + t.amount, 0);
    const prevProrated = prevTotal * monthProgress;

    if (curTotal >= 1500 && prevProrated >= 600 && curTotal > prevProrated * 1.3) {
      const pctIncrease = Math.round(((curTotal - prevProrated) / prevProrated) * 100);
      insights.push({
        id: `surge-${cat.value}`,
        severity: "warning",
        title: `${cat.label} spending is pacing faster than last month`,
        detail: `You've spent ${formatCurrency(curTotal)} on ${cat.label} so far this month, which is about ${pctIncrease}% above last month's pace at this point in the month (${formatCurrency(prevProrated)}).`,
        metricLabel: `+${pctIncrease}% vs last mo. pace`,
        category: cat.value,
      });
    }
  }

  const nonBillExpenses = currentExpenses.filter((t) => t.category !== "bills");
  if (nonBillExpenses.length >= 4) {
    const avg = nonBillExpenses.reduce((s, t) => s + t.amount, 0) / nonBillExpenses.length;
    const largest = [...nonBillExpenses].sort((a, b) => b.amount - a.amount)[0];
    if (largest && largest.amount >= Math.max(2000, avg * 1.85)) {
      insights.push({
        id: `unusual-${largest.id}`,
        severity: "info",
        title: `Unusual single purchase in ${CATEGORY_LABELS[largest.category]}`,
        detail: `"${largest.description}" (${formatCurrency(largest.amount)} on ${formatShortDate(largest.date)}) is ${(largest.amount / avg).toFixed(1)}× your typical everyday expense of ${formatCurrency(avg)}.`,
        metricLabel: formatCurrency(largest.amount),
        category: largest.category as ExpenseCategory,
      });
    }
  }

  if (summary.savingsRate !== null) {
    if (summary.savingsRate >= 20) {
      insights.push({
        id: "savings-rate-strong",
        severity: "positive",
        title: "Healthy current-month savings rate",
        detail: `You're currently retaining ${summary.savingsRate}% of this month's recorded income (${formatCurrency(summary.netSavings)} net savings so far).`,
        metricLabel: `${summary.savingsRate}% saved`,
      });
    } else if (summary.netSavings < 0) {
      insights.push({
        id: "savings-rate-negative",
        severity: "warning",
        title: "Expenses currently exceed recorded income this month",
        detail: `Recorded expenses (${formatCurrency(summary.totalExpenses)}) are ${formatCurrency(Math.abs(summary.netSavings))} higher than recorded income (${formatCurrency(summary.totalIncome)}) so far this month. Make sure all income sources are logged.`,
        metricLabel: formatCurrency(summary.netSavings),
      });
    }
  }

  const foodItems = currentExpenses.filter((t) => t.category === "food");
  const foodTotal = foodItems.reduce((s, t) => s + t.amount, 0);
  if (foodItems.length >= 3 && foodTotal >= 2500) {
    const avgFoodTx = foodTotal / foodItems.length;
    const monthlySavings = Math.round(avgFoodTx * 3);
    suggestions.push({
      id: "suggest-food",
      title: "Trim a few smaller food purchases each month",
      rationale: `You have ${foodItems.length} Food entries totaling ${formatCurrency(foodTotal)} this month (averaging ${formatCurrency(avgFoodTx)} per purchase).`,
      estimatedMonthlySavings: monthlySavings,
      actionStep: `Swapping about 3 casual takeout or cafe runs per month for home-prepped meals could free up roughly ${formatCurrency(monthlySavings)}/month without cutting out social outings.`,
      category: "food",
    });
  }

  const shoppingItems = currentExpenses.filter((t) => t.category === "shopping");
  const shoppingTotal = shoppingItems.reduce((s, t) => s + t.amount, 0);
  const shoppingLimit = budgets.categoryLimits.shopping;
  if (shoppingTotal >= 2000) {
    const targetReduction = Math.round(shoppingTotal * 0.25);
    suggestions.push({
      id: "suggest-shopping",
      title: "Use a 48-hour pause on discretionary shopping",
      rationale: `Shopping totals ${formatCurrency(shoppingTotal)} across ${shoppingItems.length} ${shoppingItems.length === 1 ? "purchase" : "purchases"} this month${shoppingLimit ? ` against a ${formatCurrency(shoppingLimit)} target` : ""}.`,
      estimatedMonthlySavings: targetReduction,
      actionStep: `Waiting 48 hours before non-urgent purchases over ₹1,500 typically trims discretionary shopping by 20–30% (~${formatCurrency(targetReduction)}/month).`,
      category: "shopping",
    });
  }

  if (summary.daysRemaining > 0 && forecast.isReliable && forecast.monthlyEstimate !== null) {
    const overage = forecast.monthlyEstimate - budgets.monthlyLimit;
    if (overage > 0) {
      const safeCap = summary.safeDailySpendRemaining;
      suggestions.push({
        id: "suggest-daily-cap",
        title: "Adjust your daily variable pace for the rest of the month",
        rationale: `To finish inside your ${formatCurrency(budgets.monthlyLimit)} monthly budget, you have ${formatCurrency(Math.max(0, summary.monthlyBudgetRemaining))} left for the remaining ${summary.daysRemaining} ${summary.daysRemaining === 1 ? "day" : "days"}.`,
        estimatedMonthlySavings: Math.round(overage),
        actionStep:
          safeCap > 0
            ? `Aiming for about ${formatCurrency(safeCap)}/day on variable expenses (down from your estimated ${formatCurrency(forecast.dailyEstimate ?? 0)}/day pace) would close the projected ${formatCurrency(overage)} gap.`
            : `Your monthly budget is already reached—focus on pausing discretionary categories until next month's cycle resets.`,
      });
    }
  }

  const travelItems = currentExpenses.filter((t) => t.category === "travel");
  const travelTotal = travelItems.reduce((s, t) => s + t.amount, 0);
  if (travelItems.length >= 2 && travelTotal >= 1200) {
    const potential = Math.round(travelTotal * 0.2);
    suggestions.push({
      id: "suggest-travel",
      title: "Bundle recurring transit passes over one-off rides",
      rationale: `Travel stands at ${formatCurrency(travelTotal)} across ${travelItems.length} trips this month.`,
      estimatedMonthlySavings: potential,
      actionStep: `If any trips were one-off rideshares, shifting even 1–2 trips a month to transit or pre-loaded commuter passes could save around ${formatCurrency(potential)}/month.`,
      category: "travel",
    });
  }

  if (suggestions.length === 0 && summary.totalExpenses > 0) {
    suggestions.push({
      id: "suggest-general-auto",
      title: "Automate a small transfer right after payday",
      rationale: `Your current month shows ${formatCurrency(summary.totalIncome)} income and ${formatCurrency(summary.totalExpenses)} expenses.`,
      estimatedMonthlySavings: summary.totalIncome > 0 ? Math.round(summary.totalIncome * 0.05) : null,
      actionStep:
        summary.totalIncome > 0
          ? `Setting aside 5% of recorded income (~${formatCurrency(summary.totalIncome * 0.05)}) at the start of the month makes savings automatic rather than leftover.`
          : "Record your regular monthly income alongside expenses so SmartSpend AI can suggest a tailored savings target.",
    });
  }

  return { insights: insights.slice(0, 5), suggestions: suggestions.slice(0, 4) };
}
