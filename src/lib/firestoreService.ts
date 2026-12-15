import type { User } from "firebase/auth";
import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
} from "firebase/firestore";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type AssistantMessage,
  type BudgetConfig,
  type ExpenseCategory,
  type PaymentMethod,
  type Transaction,
  type UserPreferences,
} from "../types/finance";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { DEFAULT_BUDGET_CONFIG } from "./demoData";
import { DEFAULT_USER_PREFERENCES } from "./storage";

const RECEIPT_CACHE_KEY = "smartspend_receipt_cache_v1";

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_EXPENSE_CATS = new Set<string>(EXPENSE_CATEGORIES.map((c) => c.value));
const VALID_INCOME_CATS = new Set<string>(INCOME_CATEGORIES.map((c) => c.value));
const VALID_PAYMENT_METHODS = new Set<string>(PAYMENT_METHODS.map((p) => p.value));

function clampMoney(val: number, min = 0): number {
  if (!Number.isFinite(val)) return min;
  const rounded = Math.round(val * 100) / 100;
  return Math.max(min, Math.min(100_000_000, rounded));
}

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
  if (clean && VALID_ID_REGEX.test(clean)) return clean;
  return `${fallbackPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeCategoryLimits(
  limits: Partial<Record<ExpenseCategory, number>>
): Partial<Record<ExpenseCategory, number>> {
  const result: Partial<Record<ExpenseCategory, number>> = {};
  for (const cat of EXPENSE_CATEGORIES) {
    const v = limits[cat.value];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
      result[cat.value] = clampMoney(v, 0);
    }
  }
  return result;
}

// Local-only receipt image cache (keeps Firestore documents small and compliant with no-base64-blob rule)
export function loadReceiptCache(): Record<string, string> {
  try {
    const raw = localStorage.getItem(RECEIPT_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveReceiptToCache(txId: string, dataUrl?: string): void {
  try {
    const cache = loadReceiptCache();
    if (dataUrl) {
      cache[txId] = dataUrl;
    } else {
      delete cache[txId];
    }
    localStorage.setItem(RECEIPT_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore localStorage quota issues for receipt preview cache
  }
}

export function removeReceiptsFromCache(txIds: string[]): void {
  try {
    const cache = loadReceiptCache();
    for (const id of txIds) {
      delete cache[id];
    }
    localStorage.setItem(RECEIPT_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === "string") return value;
  return new Date().toISOString();
}

export interface CloudWorkspaceData {
  preferences: UserPreferences;
  budgets: BudgetConfig;
}

export async function ensureUserWorkspace(
  user: User,
  fallbackPreferences: UserPreferences,
  fallbackBudgets: BudgetConfig
): Promise<boolean> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const ref = doc(db, "users", uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return false;
    }
    const displayName = (user.displayName || fallbackPreferences.displayName || "SmartSpend User")
      .trim()
      .slice(0, 60);
    const roleLabel = (fallbackPreferences.roleLabel || "Personal Finance").trim().slice(0, 60);
    const theme = fallbackPreferences.theme === "dark" ? "dark" : "light";
    const savingsGoal = clampMoney(fallbackPreferences.savingsGoal ?? DEFAULT_USER_PREFERENCES.savingsGoal);
    const thresholdRaw = fallbackPreferences.budgetAlertThreshold ?? 80;
    const budgetAlertThreshold = Math.max(50, Math.min(100, Math.round(thresholdRaw)));

    await setDoc(ref, {
      userId: uid,
      displayName: displayName || "SmartSpend User",
      roleLabel: roleLabel || "Personal Finance",
      theme,
      savingsGoal,
      budgetAlertThreshold,
      monthlyLimit: clampMoney(fallbackBudgets.monthlyLimit ?? DEFAULT_BUDGET_CONFIG.monthlyLimit),
      dailyLimit: clampMoney(fallbackBudgets.dailyLimit ?? DEFAULT_BUDGET_CONFIG.dailyLimit),
      categoryLimits: sanitizeCategoryLimits(fallbackBudgets.categoryLimits ?? {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeUserWorkspace(
  uid: string,
  onData: (data: CloudWorkspaceData) => void,
  onError?: (err: Error) => void
): () => void {
  const userPath = `users/${uid}`;
  const ref = doc(db, "users", uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      const preferences: UserPreferences = {
        displayName:
          typeof d.displayName === "string" && d.displayName.trim()
            ? d.displayName
            : DEFAULT_USER_PREFERENCES.displayName,
        roleLabel:
          typeof d.roleLabel === "string" && d.roleLabel.trim()
            ? d.roleLabel
            : DEFAULT_USER_PREFERENCES.roleLabel,
        theme: d.theme === "dark" ? "dark" : "light",
        savingsGoal:
          typeof d.savingsGoal === "number" && Number.isFinite(d.savingsGoal)
            ? d.savingsGoal
            : DEFAULT_USER_PREFERENCES.savingsGoal,
        budgetAlertThreshold:
          typeof d.budgetAlertThreshold === "number" &&
          d.budgetAlertThreshold >= 50 &&
          d.budgetAlertThreshold <= 100
            ? d.budgetAlertThreshold
            : DEFAULT_USER_PREFERENCES.budgetAlertThreshold,
      };
      const budgets: BudgetConfig = {
        monthlyLimit:
          typeof d.monthlyLimit === "number" && Number.isFinite(d.monthlyLimit)
            ? d.monthlyLimit
            : DEFAULT_BUDGET_CONFIG.monthlyLimit,
        dailyLimit:
          typeof d.dailyLimit === "number" && Number.isFinite(d.dailyLimit)
            ? d.dailyLimit
            : DEFAULT_BUDGET_CONFIG.dailyLimit,
        categoryLimits:
          d.categoryLimits && typeof d.categoryLimits === "object"
            ? sanitizeCategoryLimits(d.categoryLimits as Partial<Record<ExpenseCategory, number>>)
            : {},
      };
      onData({ preferences, budgets });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, userPath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeTransactions(
  uid: string,
  onData: (transactions: Transaction[]) => void,
  onError?: (err: Error) => void
): () => void {
  const colPath = `users/${uid}/transactions`;
  const q = query(collection(db, "users", uid, "transactions"), where("userId", "==", uid), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const receiptCache = loadReceiptCache();
      const rows: Transaction[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const type = d.type === "income" ? "income" : "expense";
        const rawCat = typeof d.category === "string" ? d.category : type === "income" ? "salary" : "other";
        const category = (
          type === "income"
            ? VALID_INCOME_CATS.has(rawCat)
              ? rawCat
              : "other-income"
            : VALID_EXPENSE_CATS.has(rawCat)
              ? rawCat
              : "other"
        ) as Transaction["category"];

        return {
          id: docSnap.id,
          amount: typeof d.amount === "number" ? d.amount : 0,
          date: typeof d.date === "string" ? d.date : new Date().toISOString().slice(0, 10),
          description: typeof d.description === "string" ? d.description : "",
          type,
          category,
          paymentMethod:
            typeof d.paymentMethod === "string" && VALID_PAYMENT_METHODS.has(d.paymentMethod)
              ? (d.paymentMethod as PaymentMethod)
              : undefined,
          receiptName: typeof d.receiptName === "string" ? d.receiptName : undefined,
          receiptDataUrl: receiptCache[docSnap.id],
          isDemo: Boolean(d.isDemo),
          createdAt: timestampToIso(d.createdAt),
        };
      });

      rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.createdAt < b.createdAt ? 1 : -1));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAssistantMessages(
  uid: string,
  onData: (messages: AssistantMessage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const colPath = `users/${uid}/assistantMessages`;
  const q = query(
    collection(db, "users", uid, "assistantMessages"),
    where("userId", "==", uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const msgs: AssistantMessage[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          role: d.role === "user" ? "user" : "assistant",
          text: typeof d.text === "string" ? d.text : "",
          source: d.source === "gemini" || d.source === "error" ? d.source : "local",
          timestamp: timestampToIso(d.createdAt),
        };
      });
      msgs.sort((a, b) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0));
      onData(msgs);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateUserPreferencesInCloud(
  uid: string,
  prefs: UserPreferences
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      displayName: (prefs.displayName.trim() || "SmartSpend User").slice(0, 60),
      roleLabel: (prefs.roleLabel.trim() || "Personal Finance").slice(0, 60),
      theme: prefs.theme === "dark" ? "dark" : "light",
      savingsGoal: clampMoney(prefs.savingsGoal, 0),
      budgetAlertThreshold: Math.max(50, Math.min(100, Math.round(prefs.budgetAlertThreshold))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function updateBudgetsInCloud(uid: string, budgets: BudgetConfig): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      monthlyLimit: clampMoney(budgets.monthlyLimit, 0),
      dailyLimit: clampMoney(budgets.dailyLimit, 0),
      categoryLimits: sanitizeCategoryLimits(budgets.categoryLimits),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function saveTransactionInCloud(
  uid: string,
  tx: {
    id?: string;
    amount: number;
    date: string;
    description: string;
    type: "income" | "expense";
    category: Transaction["category"];
    paymentMethod?: PaymentMethod;
    receiptName?: string;
    receiptDataUrl?: string;
    isDemo?: boolean;
  },
  isEdit: boolean
): Promise<string> {
  const txId = sanitizeId(tx.id ?? "", "tx");
  const docPath = `users/${uid}/transactions/${txId}`;

  const cleanDate = VALID_DATE_REGEX.test(tx.date)
    ? tx.date
    : new Date().toISOString().slice(0, 10);
  const cleanDescription = (tx.description.trim() || "Transaction").slice(0, 120);
  const cleanCategory =
    tx.type === "income"
      ? VALID_INCOME_CATS.has(tx.category)
        ? tx.category
        : "other-income"
      : VALID_EXPENSE_CATS.has(tx.category)
        ? tx.category
        : "other";
  const cleanPayment =
    tx.paymentMethod && VALID_PAYMENT_METHODS.has(tx.paymentMethod)
      ? tx.paymentMethod
      : undefined;
  const cleanReceiptName = tx.receiptName?.trim().slice(0, 120) || undefined;

  if (tx.receiptDataUrl) {
    saveReceiptToCache(txId, tx.receiptDataUrl);
  } else {
    saveReceiptToCache(txId, undefined);
  }

  try {
    if (isEdit) {
      const updatePayload: Record<string, unknown | FieldValue> = {
        amount: clampMoney(tx.amount, 0.01),
        date: cleanDate,
        description: cleanDescription,
        type: tx.type,
        category: cleanCategory,
        isDemo: false,
        updatedAt: serverTimestamp(),
        paymentMethod: cleanPayment ?? deleteField(),
        receiptName: cleanReceiptName ?? deleteField(),
      };
      await updateDoc(doc(db, "users", uid, "transactions", txId), updatePayload);
    } else {
      const createPayload: Record<string, unknown | FieldValue> = {
        userId: uid,
        amount: clampMoney(tx.amount, 0.01),
        date: cleanDate,
        description: cleanDescription,
        type: tx.type,
        category: cleanCategory,
        isDemo: Boolean(tx.isDemo),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanPayment) createPayload.paymentMethod = cleanPayment;
      if (cleanReceiptName) createPayload.receiptName = cleanReceiptName;
      await setDoc(doc(db, "users", uid, "transactions", txId), createPayload);
    }
    return txId;
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }
}

export async function deleteTransactionInCloud(uid: string, txId: string): Promise<void> {
  const docPath = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "transactions", txId));
    saveReceiptToCache(txId, undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function deleteTransactionsBatchInCloud(uid: string, txIds: string[]): Promise<void> {
  if (txIds.length === 0) return;
  const colPath = `users/${uid}/transactions`;
  try {
    const batch = writeBatch(db);
    for (const id of txIds) {
      batch.delete(doc(db, "users", uid, "transactions", id));
    }
    await batch.commit();
    removeReceiptsFromCache(txIds);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, colPath);
  }
}

// Seeds up to 10 sample INR transactions when explicitly requested by user (respecting quota guidelines)
export async function seedTransactionsBatchInCloud(
  uid: string,
  items: Transaction[]
): Promise<void> {
  const capped = items.slice(0, 10);
  if (capped.length === 0) return;
  const colPath = `users/${uid}/transactions`;
  try {
    const batch = writeBatch(db);
    for (const item of capped) {
      const txId = sanitizeId(item.id, "demo");
      const payload: Record<string, unknown | FieldValue> = {
        userId: uid,
        amount: clampMoney(item.amount, 0.01),
        date: VALID_DATE_REGEX.test(item.date) ? item.date : new Date().toISOString().slice(0, 10),
        description: (item.description.trim() || "Sample entry").slice(0, 120),
        type: item.type === "income" ? "income" : "expense",
        category: item.category,
        isDemo: Boolean(item.isDemo),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (item.paymentMethod && VALID_PAYMENT_METHODS.has(item.paymentMethod)) {
        payload.paymentMethod = item.paymentMethod;
      }
      batch.set(doc(db, "users", uid, "transactions", txId), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function saveAssistantMessageInCloud(
  uid: string,
  msg: AssistantMessage
): Promise<void> {
  const msgId = sanitizeId(msg.id, "msg");
  const docPath = `users/${uid}/assistantMessages/${msgId}`;
  try {
    await setDoc(doc(db, "users", uid, "assistantMessages", msgId), {
      userId: uid,
      role: msg.role === "user" ? "user" : "assistant",
      text: (msg.text.trim() || "...").slice(0, 4000),
      source: msg.source === "gemini" || msg.source === "error" ? msg.source : "local",
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function clearAssistantMessagesInCloud(
  uid: string,
  messageIds: string[]
): Promise<void> {
  if (messageIds.length === 0) return;
  const colPath = `users/${uid}/assistantMessages`;
  try {
    const batch = writeBatch(db);
    for (const id of messageIds) {
      batch.delete(doc(db, "users", uid, "assistantMessages", id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, colPath);
  }
}

export async function resetWorkspaceInCloud(
  uid: string,
  prefs: UserPreferences,
  budgets: BudgetConfig,
  txIds: string[],
  messageIds: string[]
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      displayName: (prefs.displayName.trim() || "SmartSpend User").slice(0, 60),
      roleLabel: (prefs.roleLabel.trim() || "Personal Finance").slice(0, 60),
      theme: prefs.theme === "dark" ? "dark" : "light",
      savingsGoal: clampMoney(prefs.savingsGoal, 0),
      budgetAlertThreshold: Math.max(50, Math.min(100, Math.round(prefs.budgetAlertThreshold))),
      monthlyLimit: clampMoney(budgets.monthlyLimit, 0),
      dailyLimit: clampMoney(budgets.dailyLimit, 0),
      categoryLimits: sanitizeCategoryLimits(budgets.categoryLimits),
      updatedAt: serverTimestamp(),
    });
    await deleteTransactionsBatchInCloud(uid, txIds);
    await clearAssistantMessagesInCloud(uid, messageIds);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}
