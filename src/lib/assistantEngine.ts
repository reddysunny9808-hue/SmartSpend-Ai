import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  type BudgetConfig,
  type ForecastResult,
  type MonthlySummary,
  type SavingsSuggestion,
  type SpendingInsight,
  type Transaction,
} from "../types/finance";
import { formatCurrency, formatShortDate } from "./analytics";

const EDUCATIONAL_NOTE =
  "Note: This response is for personal budgeting and educational support based on your app data—not professional financial advice.";

export function generateLocalAssistantReply(
  question: string,
  transactions: Transaction[],
  budgets: BudgetConfig,
  summary: MonthlySummary,
  forecast: ForecastResult,
  insights: SpendingInsight[],
  suggestions: SavingsSuggestion[]
): string {
  const q = question.toLowerCase().trim();

  // 1. Out-of-scope / unsupported topics: admit transparently rather than inventing details.
  const unsupportedPatterns = [
    /\b(stock|stocks|crypto|bitcoin|etf|invest|investment|portfolio|401k|ira|roth)\b/,
    /\b(tax|taxes|deduction|irs|filing)\b/,
    /\b(credit score|fico|mortgage|loan|interest rate|apr|refinance)\b/,
    /\b(bank account|routing number|connect my bank|plaid)\b/,
  ];
  if (unsupportedPatterns.some((rx) => rx.test(q))) {
    return `I don't have data in SmartSpend AI to answer questions about investments, taxes, credit scores, loans, or external bank accounts. I can only analyze the transactions, budgets, and spending estimates stored in this app.\n\nIf you'd like, ask me about your ${summary.monthLabel} spending, remaining budget, category totals, or expense forecast.\n\n${EDUCATIONAL_NOTE}`;
  }

  // 2. No transactions at all
  if (transactions.length === 0) {
    return `You don't have any transactions recorded yet, so I can't calculate spending totals, trends, or forecasts yet. Add a few income and expense entries in the Transactions tab (or restore sample data to explore), and I'll be able to break down your budget.\n\n${EDUCATIONAL_NOTE}`;
  }

  // 3. Specific category inquiry
  const matchedCategory = EXPENSE_CATEGORIES.find(
    (c) => q.includes(c.value) || q.includes(c.label.toLowerCase())
  );
  if (matchedCategory) {
    const monthCatTx = transactions.filter(
      (t) =>
        t.type === "expense" &&
        t.category === matchedCategory.value &&
        t.date.startsWith(summary.monthKey)
    );
    const total = monthCatTx.reduce((s, t) => s + t.amount, 0);
    if (monthCatTx.length === 0) {
      return `You have no ${matchedCategory.label} expenses recorded in ${summary.monthLabel}, so there isn't enough data in this category to analyze yet.\n\n${EDUCATIONAL_NOTE}`;
    }
    const largest = [...monthCatTx].sort((a, b) => b.amount - a.amount)[0];
    const catForecast = forecast.categoryEstimates.find(
      (c) => c.category === matchedCategory.value
    );
    const catLimit = budgets.categoryLimits[matchedCategory.value];

    const parts = [
      `In ${summary.monthLabel}, you spent ${formatCurrency(total)} on ${matchedCategory.label} across ${monthCatTx.length} ${monthCatTx.length === 1 ? "entry" : "entries"} (${summary.totalExpenses > 0 ? Math.round((total / summary.totalExpenses) * 100) : 0}% of monthly expenses).`,
      `Your largest ${matchedCategory.label} transaction was "${largest.description}" for ${formatCurrency(largest.amount)} on ${formatShortDate(largest.date)}.`,
    ];
    if (catLimit) {
      const diff = catLimit - total;
      parts.push(
        diff >= 0
          ? `That leaves ${formatCurrency(diff)} remaining in your ${formatCurrency(catLimit)} ${matchedCategory.label} target.`
          : `That is ${formatCurrency(Math.abs(diff))} over your ${formatCurrency(catLimit)} ${matchedCategory.label} target.`
      );
    }
    if (catForecast?.reliable && catForecast.estimatedMonthly !== null) {
      parts.push(
        `Estimated month-end total for ${matchedCategory.label}: ~${formatCurrency(catForecast.estimatedMonthly)} (estimate only, not guaranteed).`
      );
    }
    return `${parts.join("\n\n")}\n\n${EDUCATIONAL_NOTE}`;
  }

  // 4. Safe daily spend / remaining budget / will I stay on budget?
  if (
    /\b(budget|safe|spend per day|daily limit|remaining|stay on|exceed|over budget|left)\b/.test(q)
  ) {
    const lines = [
      `Here is your ${summary.monthLabel} budget snapshot:`,
      `• Spent so far: ${formatCurrency(summary.totalExpenses)} of ${formatCurrency(budgets.monthlyLimit)} (${summary.monthlyBudgetPercentUsed}%).`,
      `• Actual remaining: ${summary.monthlyBudgetRemaining >= 0 ? formatCurrency(summary.monthlyBudgetRemaining) : `${formatCurrency(Math.abs(summary.monthlyBudgetRemaining))} over limit`}.`,
      `• Today's spending: ${formatCurrency(summary.todayExpenses)} vs. ${formatCurrency(budgets.dailyLimit)} daily budget.`,
    ];
    if (summary.daysRemaining > 0) {
      lines.push(
        `• Safe daily average for the remaining ${summary.daysRemaining} days: ${formatCurrency(summary.safeDailySpendRemaining)}/day.`
      );
    }
    if (forecast.isReliable && forecast.monthlyEstimate !== null) {
      const diff = forecast.monthlyEstimate - budgets.monthlyLimit;
      lines.push(
        diff > 0
          ? `• Forecast check (estimate only): You're pacing toward ~${formatCurrency(forecast.monthlyEstimate)}, which is about ${formatCurrency(diff)} over your monthly budget.`
          : `• Forecast check (estimate only): You're pacing toward ~${formatCurrency(forecast.monthlyEstimate)}, leaving roughly ${formatCurrency(Math.abs(diff))} of headroom.`
      );
    } else {
      lines.push(
        `• Forecast check: Not enough expense history yet to estimate month-end total (${forecast.insufficientReason ?? "add more entries"}).`
      );
    }
    return `${lines.join("\n")}\n\n${EDUCATIONAL_NOTE}`;
  }

  // 5. Forecast / prediction questions
  if (/\b(forecast|predict|estimate|upcoming|next week|end of month|project)\b/.test(q)) {
    if (!forecast.isReliable || forecast.monthlyEstimate === null) {
      return `There isn't enough reliable expense history yet to generate a forecast. ${forecast.insufficientReason ?? ""}\n\nTo unlock estimates: ${forecast.recommendedDataSteps.join(" ")}\n\n${EDUCATIONAL_NOTE}`;
    }
    const lines = [
      `Here are your current spending estimates for ${forecast.forecastPeriodLabel} (estimates based on ${forecast.basisExpenseCount} expenses across ${forecast.basisDays} days—not guaranteed outcomes):`,
      `• Estimated daily variable spend: ${formatCurrency(forecast.dailyEstimate ?? 0)}/day`,
      `• Estimated weekly variable spend: ${formatCurrency(forecast.weeklyEstimate ?? 0)}/week`,
      `• Estimated month-end total: ${formatCurrency(forecast.monthlyEstimate)}`,
    ];
    if (forecast.drivers.length > 0) {
      lines.push(`\nWhy: ${forecast.drivers.slice(0, 2).join(" ")}`);
    }
    return `${lines.join("\n")}\n\n${EDUCATIONAL_NOTE}`;
  }

  // 6. Savings / how to save / tips / reduce spending
  if (/\b(save|saving|savings|cut|reduce|tip|suggest|improve|help)\b/.test(q)) {
    const lines = [
      `In ${summary.monthLabel}, your recorded net savings is ${formatCurrency(summary.netSavings)}${summary.savingsRate !== null ? ` (${summary.savingsRate}% of recorded income)` : ""}.`,
    ];
    if (suggestions.length > 0) {
      lines.push("Practical ideas based on your actual transactions:");
      for (const s of suggestions.slice(0, 3)) {
        lines.push(
          `• ${s.title}: ${s.actionStep}${s.estimatedMonthlySavings ? ` (est. ~${formatCurrency(s.estimatedMonthlySavings)}/mo)` : ""}`
        );
      }
    } else {
      lines.push("Add a few more categorized expense entries so I can tailor specific suggestions.");
    }
    return `${lines.join("\n")}\n\n${EDUCATIONAL_NOTE}`;
  }

  // 7. Top / biggest / trend / growing fastest
  if (/\b(most|top|biggest|largest|highest|trend|growing|fastest|unusual|spike)\b/.test(q)) {
    const monthExp = transactions.filter(
      (t) => t.type === "expense" && t.date.startsWith(summary.monthKey)
    );
    if (monthExp.length === 0) {
      return `No expenses are logged for ${summary.monthLabel} yet, so I can't identify top categories or trends.\n\n${EDUCATIONAL_NOTE}`;
    }
    const topCats = summary.categoryBreakdown
      .slice(0, 3)
      .map((c) => `${c.label} (${formatCurrency(c.amount)}, ${Math.round(c.percentage)}%)`)
      .join(", ");
    const biggestTx = [...monthExp].sort((a, b) => b.amount - a.amount)[0];
    const surgeInsight = insights.find((i) => i.id.startsWith("surge-"));

    const parts = [
      `Your top spending categories in ${summary.monthLabel} are: ${topCats}.`,
      `Your largest single expense this month is "${biggestTx.description}" (${CATEGORY_LABELS[biggestTx.category]}) at ${formatCurrency(biggestTx.amount)} on ${formatShortDate(biggestTx.date)}.`,
    ];
    if (surgeInsight) {
      parts.push(`Trend highlight: ${surgeInsight.detail}`);
    }
    return `${parts.join("\n\n")}\n\n${EDUCATIONAL_NOTE}`;
  }

  // 8. Income summary
  if (/\b(income|earn|salary|paycheck|made)\b/.test(q)) {
    const monthInc = transactions.filter(
      (t) => t.type === "income" && t.date.startsWith(summary.monthKey)
    );
    if (monthInc.length === 0) {
      return `You have no income transactions recorded for ${summary.monthLabel} yet. Add your paycheck, stipend, or freelance income in the Transactions tab to track your savings rate.\n\n${EDUCATIONAL_NOTE}`;
    }
    const list = monthInc
      .map((t) => `• ${t.description}: ${formatCurrency(t.amount)} (${formatShortDate(t.date)})`)
      .join("\n");
    return `Recorded income for ${summary.monthLabel} totals ${formatCurrency(summary.totalIncome)}:\n${list}\n\nAfter ${formatCurrency(summary.totalExpenses)} in expenses, your net savings so far is ${formatCurrency(summary.netSavings)}.\n\n${EDUCATIONAL_NOTE}`;
  }

  // 9. General helpful overview
  const topCat = summary.categoryBreakdown[0];
  return [
    `Here's a quick summary of your ${summary.monthLabel} finances based on your stored entries:`,
    `• Income: ${formatCurrency(summary.totalIncome)} | Expenses: ${formatCurrency(summary.totalExpenses)} | Net Savings: ${formatCurrency(summary.netSavings)}`,
    `• Monthly budget: ${formatCurrency(budgets.monthlyLimit)} (${summary.monthlyBudgetRemaining >= 0 ? `${formatCurrency(summary.monthlyBudgetRemaining)} remaining` : `${formatCurrency(Math.abs(summary.monthlyBudgetRemaining))} over`})`,
    topCat
      ? `• Highest category: ${topCat.label} at ${formatCurrency(topCat.amount)} (${Math.round(topCat.percentage)}% of expenses).`
      : "• No expenses logged this month yet.",
    forecast.isReliable && forecast.monthlyEstimate !== null
      ? `• Month-end estimate: ~${formatCurrency(forecast.monthlyEstimate)} (estimate only, not guaranteed).`
      : "• Forecast: Add at least 5 expenses across 3+ days to unlock spending estimates.",
    "\nTry asking about a specific category (like Food or Travel), your safe daily spend, or savings ideas.",
    `\n${EDUCATIONAL_NOTE}`,
  ].join("\n");
}
