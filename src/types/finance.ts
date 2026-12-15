export type TransactionType = "income" | "expense";

export type ExpenseCategory =
  | "food"
  | "travel"
  | "shopping"
  | "education"
  | "bills"
  | "health"
  | "other";

export type IncomeCategory = "salary" | "freelance" | "stipend" | "other";

export type Category = ExpenseCategory | IncomeCategory;

export type PaymentMethod = "upi" | "card" | "bank" | "cash" | "wallet";

export interface Transaction {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  description: string;
  type: TransactionType;
  category: Category;
  paymentMethod?: PaymentMethod;
  receiptName?: string;
  receiptDataUrl?: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface BudgetConfig {
  dailyLimit: number;
  monthlyLimit: number;
  categoryLimits: Partial<Record<ExpenseCategory, number>>;
}

export interface UserPreferences {
  theme: "light" | "dark";
  displayName: string;
  roleLabel: string;
  savingsGoal: number;
  budgetAlertThreshold: number;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  label: string;
  amount: number;
  percentage: number;
  count: number;
  color: string;
}

export interface DailySeriesPoint {
  day: number;
  date: string;
  label: string;
  actualDaily: number | null;
  cumulativeActual: number | null;
  cumulativeForecast: number | null;
  budgetPace: number;
}

export interface WeeklySeriesPoint {
  weekLabel: string;
  expenses: number;
  income: number;
}

export interface MonthlyHistoryPoint {
  monthKey: string;
  monthLabel: string;
  shortLabel: string;
  income: number;
  expenses: number;
  savings: number;
}

export interface MonthlySummary {
  monthKey: string;
  monthLabel: string;
  daysInMonth: number;
  currentDayOfMonth: number;
  daysRemaining: number;
  totalBalance: number;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number | null;
  todayExpenses: number;
  dailyBudgetRemaining: number;
  monthlyBudgetRemaining: number;
  monthlyBudgetPercentUsed: number;
  dailyBudgetPercentUsed: number;
  averageDailyExpense: number;
  safeDailySpendRemaining: number;
  categoryBreakdown: CategoryBreakdownItem[];
  dailySeries: DailySeriesPoint[];
  demoCount: number;
  userCount: number;
}

export interface CategoryForecastItem {
  category: ExpenseCategory;
  label: string;
  actualThisMonth: number;
  estimatedMonthly: number | null;
  transactionCount: number;
  reliable: boolean;
  note: string;
}

export interface ForecastResult {
  isReliable: boolean;
  confidenceLevel: "insufficient" | "low" | "moderate" | "solid";
  insufficientReason?: string;
  recommendedDataSteps: string[];
  basisDays: number;
  basisExpenseCount: number;
  forecastPeriodLabel: string;
  dailyEstimate: number | null;
  weeklyEstimate: number | null;
  monthlyEstimate: number | null;
  remainingMonthProjectedSpend: number | null;
  drivers: string[];
  categoryEstimates: CategoryForecastItem[];
}

export interface FinancialHealthFactor {
  label: string;
  status: "strong" | "moderate" | "attention";
  detail: string;
}

export interface FinancialHealthScore {
  hasData: boolean;
  score: number | null;
  grade: string;
  summary: string;
  factors: FinancialHealthFactor[];
}

export interface AppNotification {
  id: string;
  severity: "danger" | "warning" | "info";
  title: string;
  detail: string;
  targetTab: NavTab;
}

export interface SpendingInsight {
  id: string;
  severity: "info" | "warning" | "positive";
  title: string;
  detail: string;
  metricLabel: string;
  category?: ExpenseCategory;
}

export interface SavingsSuggestion {
  id: string;
  title: string;
  rationale: string;
  estimatedMonthlySavings: number | null;
  actionStep: string;
  category?: ExpenseCategory;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  source?: "local" | "gemini" | "error";
}

export type NavTab =
  | "dashboard"
  | "transactions"
  | "budgets"
  | "insights"
  | "assistant"
  | "reports"
  | "settings"
  | "picture-editor";

export const EXPENSE_CATEGORIES: Array<{
  value: ExpenseCategory;
  label: string;
  color: string;
}> = [
  { value: "food", label: "Food", color: "#0d9488" },
  { value: "bills", label: "Bills", color: "#1e3a8a" },
  { value: "travel", label: "Travel", color: "#0284c7" },
  { value: "shopping", label: "Shopping", color: "#7c3aed" },
  { value: "education", label: "Education", color: "#4f46e5" },
  { value: "health", label: "Health", color: "#059669" },
  { value: "other", label: "Other", color: "#64748b" },
];

export const INCOME_CATEGORIES: Array<{
  value: IncomeCategory;
  label: string;
}> = [
  { value: "salary", label: "Salary" },
  { value: "freelance", label: "Freelance" },
  { value: "stipend", label: "Stipend / Scholarship" },
  { value: "other", label: "Other Income" },
];

export const PAYMENT_METHODS: Array<{
  value: PaymentMethod;
  label: string;
}> = [
  { value: "upi", label: "UPI" },
  { value: "card", label: "Debit / Credit Card" },
  { value: "bank", label: "Bank Transfer" },
  { value: "cash", label: "Cash" },
  { value: "wallet", label: "Digital Wallet" },
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: "UPI",
  card: "Card",
  bank: "Bank Transfer",
  cash: "Cash",
  wallet: "Wallet",
};

export const CATEGORY_LABELS: Record<Category, string> = {
  food: "Food",
  travel: "Travel",
  shopping: "Shopping",
  education: "Education",
  bills: "Bills",
  health: "Health",
  salary: "Salary",
  freelance: "Freelance",
  stipend: "Stipend / Scholarship",
  other: "Other",
};
