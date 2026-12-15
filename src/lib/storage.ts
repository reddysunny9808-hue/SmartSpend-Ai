import type {
  AssistantMessage,
  BudgetConfig,
  Transaction,
  UserPreferences,
} from "../types/finance";
import { createDemoTransactions, DEFAULT_BUDGET_CONFIG } from "./demoData";

const KEYS = {
  TRANSACTIONS: "smartspend_transactions_inr_v1",
  BUDGETS: "smartspend_budgets_inr_v1",
  CHAT: "smartspend_chat_inr_v1",
  INITIALIZED: "smartspend_initialized_inr_v1",
  PREFERENCES: "smartspend_preferences_inr_v1",
} as const;

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: "light",
  displayName: "Rishikesh Reddy",
  roleLabel: "CSE · 3GN24CS115",
  savingsGoal: 20000,
  budgetAlertThreshold: 80,
};

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadInitialTransactions(): Transaction[] {
  try {
    const initialized = localStorage.getItem(KEYS.INITIALIZED);
    const saved = safeParse<Transaction[]>(localStorage.getItem(KEYS.TRANSACTIONS));
    if (Array.isArray(saved) && initialized === "true") {
      return saved.filter(
        (t) =>
          t &&
          typeof t.id === "string" &&
          typeof t.amount === "number" &&
          Number.isFinite(t.amount) &&
          typeof t.date === "string" &&
          typeof t.description === "string" &&
          (t.type === "income" || t.type === "expense")
      );
    }
    const demo = createDemoTransactions();
    localStorage.setItem(KEYS.TRANSACTIONS, JSON.stringify(demo));
    localStorage.setItem(KEYS.INITIALIZED, "true");
    return demo;
  } catch {
    return createDemoTransactions();
  }
}

export function saveTransactions(transactions: Transaction[]): boolean {
  try {
    localStorage.setItem(KEYS.TRANSACTIONS, JSON.stringify(transactions));
    localStorage.setItem(KEYS.INITIALIZED, "true");
    return true;
  } catch {
    return false;
  }
}

export function loadBudgets(): BudgetConfig {
  try {
    const saved = safeParse<BudgetConfig>(localStorage.getItem(KEYS.BUDGETS));
    if (
      saved &&
      typeof saved.dailyLimit === "number" &&
      typeof saved.monthlyLimit === "number" &&
      saved.dailyLimit > 0 &&
      saved.monthlyLimit > 0
    ) {
      return {
        dailyLimit: saved.dailyLimit,
        monthlyLimit: saved.monthlyLimit,
        categoryLimits: saved.categoryLimits ?? {},
      };
    }
    localStorage.setItem(KEYS.BUDGETS, JSON.stringify(DEFAULT_BUDGET_CONFIG));
    return DEFAULT_BUDGET_CONFIG;
  } catch {
    return DEFAULT_BUDGET_CONFIG;
  }
}

export function saveBudgets(budgets: BudgetConfig): boolean {
  try {
    localStorage.setItem(KEYS.BUDGETS, JSON.stringify(budgets));
    return true;
  } catch {
    return false;
  }
}

export function loadChatHistory(): AssistantMessage[] {
  try {
    const saved = safeParse<AssistantMessage[]>(localStorage.getItem(KEYS.CHAT));
    if (Array.isArray(saved)) {
      return saved.slice(-30);
    }
    return [];
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: AssistantMessage[]): void {
  try {
    localStorage.setItem(KEYS.CHAT, JSON.stringify(messages.slice(-30)));
  } catch {
    // ignore storage quota errors for chat history
  }
}

export function loadUserPreferences(): UserPreferences {
  try {
    const saved = safeParse<Partial<UserPreferences>>(localStorage.getItem(KEYS.PREFERENCES));
    if (saved) {
      return {
        theme: saved.theme === "dark" ? "dark" : "light",
        displayName:
          typeof saved.displayName === "string" && saved.displayName.trim()
            ? saved.displayName
            : DEFAULT_USER_PREFERENCES.displayName,
        roleLabel:
          typeof saved.roleLabel === "string" && saved.roleLabel.trim()
            ? saved.roleLabel
            : DEFAULT_USER_PREFERENCES.roleLabel,
        savingsGoal:
          typeof saved.savingsGoal === "number" &&
          Number.isFinite(saved.savingsGoal) &&
          saved.savingsGoal > 0
            ? saved.savingsGoal
            : DEFAULT_USER_PREFERENCES.savingsGoal,
        budgetAlertThreshold:
          typeof saved.budgetAlertThreshold === "number" &&
          saved.budgetAlertThreshold >= 50 &&
          saved.budgetAlertThreshold <= 100
            ? saved.budgetAlertThreshold
            : DEFAULT_USER_PREFERENCES.budgetAlertThreshold,
      };
    }
    return DEFAULT_USER_PREFERENCES;
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

export function saveUserPreferences(prefs: UserPreferences): boolean {
  try {
    localStorage.setItem(KEYS.PREFERENCES, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

export function resetAllLocalData(): void {
  try {
    localStorage.removeItem(KEYS.TRANSACTIONS);
    localStorage.removeItem(KEYS.BUDGETS);
    localStorage.removeItem(KEYS.CHAT);
    localStorage.removeItem(KEYS.INITIALIZED);
    localStorage.removeItem(KEYS.PREFERENCES);
  } catch {
    // ignore
  }
}
