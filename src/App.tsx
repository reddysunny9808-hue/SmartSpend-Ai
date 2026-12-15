/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  Cloud,
  FileBarChart2,
  GraduationCap,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PieChart as PieChartIcon,
  Plus,
  ReceiptText,
  Search,
  Settings,
  Sparkles,
  Sun,
  Wallet,
  X,
} from "lucide-react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { AnimatePresence, motion } from "motion/react";
import type {
  AssistantMessage,
  BudgetConfig,
  NavTab,
  Transaction,
  UserPreferences,
} from "./types/finance";
import {
  DEFAULT_USER_PREFERENCES,
  loadBudgets,
  loadChatHistory,
  loadInitialTransactions,
  loadUserPreferences,
  resetAllLocalData,
  saveBudgets,
  saveChatHistory,
  saveTransactions,
  saveUserPreferences,
} from "./lib/storage";
import { createDemoTransactions, DEFAULT_BUDGET_CONFIG } from "./lib/demoData";
import {
  computeExpenseForecast,
  computeFinancialHealthScore,
  computeInsightsAndSuggestions,
  computeMonthlyHistory,
  computeMonthlySummary,
  computeNotifications,
  computeWeeklySeries,
} from "./lib/analytics";
import { DashboardView } from "./components/DashboardView";
import { TransactionsView } from "./components/TransactionsView";
import { BudgetsView } from "./components/BudgetsView";
import { InsightsView } from "./components/InsightsView";
import { AssistantView } from "./components/AssistantView";
import { ReportsView } from "./components/ReportsView";
import { SettingsView } from "./components/SettingsView";
import { PictureEditorView } from "./components/PictureEditorView";
import {
  TransactionModal,
  type TransactionFormPayload,
} from "./components/TransactionModal";
import { LandingCoverView } from "./components/LandingCoverView";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { FloatingAssistantButton } from "./components/FloatingAssistantButton";
import { PWAInstallBanner, PWAInstallButton } from "./components/PWAInstallButton";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { auth, signInWithGoogle, signOutUser } from "./lib/firebase";
import {
  clearAssistantMessagesInCloud,
  deleteTransactionInCloud,
  deleteTransactionsBatchInCloud,
  ensureUserWorkspace,
  resetWorkspaceInCloud,
  saveAssistantMessageInCloud,
  saveTransactionInCloud,
  seedTransactionsBatchInCloud,
  subscribeAssistantMessages,
  subscribeTransactions,
  subscribeUserWorkspace,
  updateBudgetsInCloud,
  updateUserPreferencesInCloud,
} from "./lib/firestoreService";

const SIDEBAR_NAV: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "transactions", label: "Transactions", icon: ReceiptText },
  { id: "budgets", label: "Budgets", icon: Wallet },
  { id: "insights", label: "AI Insights", icon: Sparkles },
  { id: "assistant", label: "AI Assistant", icon: Bot },
  { id: "reports", label: "Reports", icon: FileBarChart2 },
  { id: "settings", label: "Settings", icon: Settings },
];

const VIEW_HEADERS: Record<NavTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Total balance, holographic accounts, cashflow cap, and AI health score in INR (₹)",
  },
  transactions: {
    title: "Transactions",
    subtitle: "Search, filter by date or category, attach receipts, and export your INR ledger",
  },
  budgets: {
    title: "Budgets",
    subtitle: "Set monthly and category budgets with real-time spending alerts and forecasts",
  },
  insights: {
    title: "AI Insights & Analytics",
    subtitle: "Spending forecasts, interactive analytics, anomaly detection, and savings playbook",
  },
  assistant: {
    title: "AI Financial Assistant",
    subtitle: "Ask questions strictly grounded in your recorded transactions and budgets",
  },
  reports: {
    title: "Reports",
    subtitle: "AI-generated monthly financial summaries with CSV export and print-ready statements",
  },
  settings: {
    title: "Settings",
    subtitle: "Manage theme, profile, monthly savings goal, backups, and cloud sync",
  },
  "picture-editor": {
    title: "Live Picture Editor",
    subtitle: "Point at any receipt or picture and speak or apply instant regional canvas edits",
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function App() {
  const [showCover, setShowCover] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hydrating, setHydrating] = useState(true);
  const [globalSearch, setGlobalSearch] = useState("");

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [fatalFirestoreError, setFatalFirestoreError] = useState<Error | null>(null);

  const [preferences, setPreferences] = useState<UserPreferences>(() => loadUserPreferences());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<BudgetConfig>(() => loadBudgets());
  const [chatMessages, setChatMessages] = useState<AssistantMessage[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [confirmRemoveDemoOpen, setConfirmRemoveDemoOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const chatMessagesRef = useRef<AssistantMessage[]>([]);
  chatMessagesRef.current = chatMessages;
  const preferencesRef = useRef<UserPreferences>(preferences);
  preferencesRef.current = preferences;
  const budgetsRef = useRef<BudgetConfig>(budgets);
  budgetsRef.current = budgets;

  const [serverCapabilities, setServerCapabilities] = useState<{
    geminiConfigured: boolean | null;
    liveAvailable: boolean | null;
  }>({ geminiConfigured: null, liveAvailable: null });

  if (fatalFirestoreError) {
    throw fatalFirestoreError;
  }

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [preferences.theme]);

  // Close notification popover on outside click
  useEffect(() => {
    if (!notifOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClick);
    return () => window.removeEventListener("mousedown", handleClick);
  }, [notifOpen]);

  // Track Firebase Auth readiness & current user
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load server capabilities once
  useEffect(() => {
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { geminiConfigured?: boolean; liveAvailable?: boolean } | null) => {
        if (data) {
          setServerCapabilities({
            geminiConfigured: Boolean(data.geminiConfigured),
            liveAvailable: Boolean(data.liveAvailable),
          });
        }
      })
      .catch(() => {
        setServerCapabilities({ geminiConfigured: false, liveAvailable: false });
      });
  }, []);

  // Gate data loading & Firestore real-time sync on authReady
  const cloudUid = authUser?.emailVerified ? authUser.uid : null;
  useEffect(() => {
    if (!authReady) return;

    if (!cloudUid || !authUser) {
      setCloudSynced(false);
      setTransactions(loadInitialTransactions());
      setBudgets(loadBudgets());
      setChatMessages(loadChatHistory());
      setPreferences(loadUserPreferences());
      setHydrating(false);
      return;
    }

    let cancelled = false;
    let unsubWorkspace: (() => void) | null = null;
    let unsubTx: (() => void) | null = null;
    let unsubChat: (() => void) | null = null;

    setHydrating(true);

    (async () => {
      try {
        await ensureUserWorkspace(authUser, preferencesRef.current, budgetsRef.current);
        if (cancelled) return;

        unsubWorkspace = subscribeUserWorkspace(
          cloudUid,
          ({ preferences: cloudPrefs, budgets: cloudBudgets }) => {
            setPreferences(cloudPrefs);
            setBudgets(cloudBudgets);
            setCloudSynced(true);
          },
          (err) => setFatalFirestoreError(err)
        );

        unsubTx = subscribeTransactions(
          cloudUid,
          (cloudTxs) => {
            setTransactions(cloudTxs);
            setHydrating(false);
            setCloudSynced(true);
          },
          (err) => setFatalFirestoreError(err)
        );

        unsubChat = subscribeAssistantMessages(
          cloudUid,
          (cloudMsgs) => {
            setChatMessages(cloudMsgs);
          },
          (err) => setFatalFirestoreError(err)
        );
      } catch (err) {
        if (!cancelled) {
          setHydrating(false);
          setFatalFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    })();

    return () => {
      cancelled = true;
      unsubWorkspace?.();
      unsubTx?.();
      unsubChat?.();
    };
  }, [authReady, cloudUid, authUser]);

  const showToast = (text: string, tone: "success" | "error" = "success") => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, 3400);
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      showToast("Signed in — syncing with Firebase Cloud Firestore.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not sign in with Google.";
      if (!msg.includes("popup-closed-by-user")) {
        showToast("Google sign-in was cancelled or blocked by your browser.", "error");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
      showToast("Signed out — switched back to local browser storage.");
    } catch {
      showToast("Could not sign out cleanly. Please try again.", "error");
    } finally {
      setAuthBusy(false);
    }
  };

  const forecast = useMemo(() => computeExpenseForecast(transactions), [transactions]);
  const summary = useMemo(
    () => computeMonthlySummary(transactions, budgets, forecast),
    [transactions, budgets, forecast]
  );
  const { insights, suggestions } = useMemo(
    () => computeInsightsAndSuggestions(transactions, budgets, summary, forecast),
    [transactions, budgets, summary, forecast]
  );
  const healthScore = useMemo(
    () => computeFinancialHealthScore(transactions, budgets, summary, forecast),
    [transactions, budgets, summary, forecast]
  );
  const weeklySeries = useMemo(() => computeWeeklySeries(transactions), [transactions]);
  const monthlyHistory = useMemo(() => computeMonthlyHistory(transactions), [transactions]);
  const notifications = useMemo(
    () =>
      computeNotifications(
        budgets,
        summary,
        forecast,
        insights,
        preferences.budgetAlertThreshold
      ),
    [budgets, summary, forecast, insights, preferences.budgetAlertThreshold]
  );

  const handleUpdatePreferences = (next: UserPreferences) => {
    setPreferences(next);
    saveUserPreferences(next);
    if (cloudUid) {
      void updateUserPreferencesInCloud(cloudUid, next).catch(() => {
        showToast("Could not sync preferences to Cloud Firestore.", "error");
      });
    }
  };

  const toggleTheme = () => {
    const nextTheme = preferences.theme === "dark" ? "light" : "dark";
    handleUpdatePreferences({ ...preferences, theme: nextTheme });
  };

  const handleSaveTransaction = (data: TransactionFormPayload) => {
    const isEdit = Boolean(data.id);
    const txId = data.id || `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (cloudUid) {
      void saveTransactionInCloud(cloudUid, { ...data, id: txId }, isEdit)
        .then(() => {
          showToast(isEdit ? "Transaction updated in Cloud Firestore." : "Transaction saved to Cloud Firestore.");
        })
        .catch(() => {
          showToast("Failed to save transaction to Cloud Firestore.", "error");
        });
      return;
    }

    let next: Transaction[];
    if (isEdit) {
      next = transactions
        .map((t) =>
          t.id === data.id
            ? {
                ...t,
                amount: data.amount,
                date: data.date,
                description: data.description,
                type: data.type,
                category: data.category,
                paymentMethod: data.paymentMethod,
                receiptName: data.receiptName,
                receiptDataUrl: data.receiptDataUrl,
                isDemo: false,
              }
            : t
        )
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
      showToast("Transaction updated.");
    } else {
      const created: Transaction = {
        id: txId,
        amount: data.amount,
        date: data.date,
        description: data.description,
        type: data.type,
        category: data.category,
        paymentMethod: data.paymentMethod,
        receiptName: data.receiptName,
        receiptDataUrl: data.receiptDataUrl,
        isDemo: false,
        createdAt: new Date().toISOString(),
      };
      next = [created, ...transactions].sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : 0
      );
      showToast("Transaction saved.");
    }

    setTransactions(next);
    if (!saveTransactions(next)) {
      showToast("Storage limit reached — try saving without a large receipt image.", "error");
    }
  };

  const handleDeleteTransaction = (id: string) => {
    if (cloudUid) {
      void deleteTransactionInCloud(cloudUid, id)
        .then(() => showToast("Transaction deleted from Cloud Firestore."))
        .catch(() => showToast("Failed to delete transaction from Cloud Firestore.", "error"));
      return;
    }

    const next = transactions.filter((t) => t.id !== id);
    setTransactions(next);
    saveTransactions(next);
    showToast("Transaction deleted.");
  };

  const handleRemoveDemoData = () => {
    if (cloudUid) {
      const demoIds = transactions.filter((t) => t.isDemo).map((t) => t.id);
      void deleteTransactionsBatchInCloud(cloudUid, demoIds)
        .then(() => showToast("All sample data removed from Cloud Firestore."))
        .catch(() => showToast("Failed to remove sample data.", "error"));
      return;
    }

    const next = transactions.filter((t) => !t.isDemo);
    setTransactions(next);
    saveTransactions(next);
    showToast("All sample data removed.");
  };

  const handleRestoreDemoData = () => {
    const demo = createDemoTransactions();
    if (cloudUid) {
      void seedTransactionsBatchInCloud(cloudUid, demo.slice(0, 10))
        .then(() => showToast("10 sample INR records added to Cloud Firestore."))
        .catch(() => showToast("Could not add sample records to Cloud Firestore.", "error"));
      return;
    }

    const existingUserTx = transactions.filter((t) => !t.isDemo);
    const next = [...existingUserTx, ...demo].sort((a, b) =>
      a.date < b.date ? 1 : a.date > b.date ? -1 : 0
    );
    setTransactions(next);
    saveTransactions(next);
    showToast("Sample INR data loaded.");
  };

  const handleSaveBudgets = (next: BudgetConfig) => {
    setBudgets(next);
    if (cloudUid) {
      void updateBudgetsInCloud(cloudUid, next)
        .then(() => showToast("Budget limits synced to Cloud Firestore."))
        .catch(() => showToast("Could not sync budgets to Cloud Firestore.", "error"));
      return;
    }

    if (!saveBudgets(next)) {
      showToast("Could not save budgets to localStorage.", "error");
    } else {
      showToast("Budget limits updated.");
    }
  };

  const handleMessagesChange = (next: AssistantMessage[]) => {
    const prevIds = new Set(chatMessagesRef.current.map((m) => m.id));
    setChatMessages(next);

    if (cloudUid) {
      if (next.length === 0) {
        const toDelete = chatMessagesRef.current.map((m) => m.id);
        void clearAssistantMessagesInCloud(cloudUid, toDelete).catch(() => {
          showToast("Could not clear cloud chat history.", "error");
        });
        return;
      }
      const added = next.filter((m) => !prevIds.has(m.id));
      for (const msg of added) {
        void saveAssistantMessageInCloud(cloudUid, msg).catch(() => {
          showToast("Could not save assistant message to Cloud Firestore.", "error");
        });
      }
      return;
    }

    saveChatHistory(next);
  };

  const handleResetAllData = () => {
    if (cloudUid) {
      const txIds = transactions.map((t) => t.id);
      const msgIds = chatMessages.map((m) => m.id);
      const freshPrefs: UserPreferences = {
        ...DEFAULT_USER_PREFERENCES,
        displayName: authUser?.displayName?.slice(0, 60) || DEFAULT_USER_PREFERENCES.displayName,
      };
      void resetWorkspaceInCloud(cloudUid, freshPrefs, DEFAULT_BUDGET_CONFIG, txIds, msgIds)
        .then(() => showToast("Cloud workspace cleared and reset to defaults."))
        .catch(() => showToast("Could not reset cloud workspace.", "error"));
      return;
    }

    resetAllLocalData();
    const freshDemo = createDemoTransactions();
    setTransactions(freshDemo);
    saveTransactions(freshDemo);
    setBudgets(DEFAULT_BUDGET_CONFIG);
    saveBudgets(DEFAULT_BUDGET_CONFIG);
    setChatMessages([]);
    setPreferences(DEFAULT_USER_PREFERENCES);
    saveUserPreferences(DEFAULT_USER_PREFERENCES);
    showToast("Workspace reset to default sample state.");
  };

  const openNewTransactionModal = () => {
    setEditingTx(null);
    setModalOpen(true);
  };

  const openEditTransactionModal = (tx: Transaction) => {
    setEditingTx(tx);
    setModalOpen(true);
  };

  const navigateTo = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    setNotifOpen(false);
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab !== "transactions") {
      navigateTo("transactions");
    }
  };

  if (showCover) {
    return (
      <>
        <LandingCoverView
          summary={summary}
          budgets={budgets}
          forecast={forecast}
          theme={preferences.theme}
          authUser={authUser}
          authBusy={authBusy}
          onSignIn={() => void handleGoogleSignIn()}
          onToggleTheme={toggleTheme}
          onLaunchApp={(initialTab = "dashboard") => {
            setActiveTab(initialTab);
            setShowCover(false);
          }}
        />
        <PWAInstallBanner onInstalled={() => showToast("SmartSpend AI installed!")} />
        <OfflineIndicator />
      </>
    );
  }

  const activeHeader = VIEW_HEADERS[activeTab];
  const isDark = preferences.theme === "dark";

  const sidebarContent = (
    <div className="glass-chrome flex h-full flex-col rounded-none border-r lg:rounded-[26px] lg:border">
      {/* Sidebar Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200/60 px-5 dark:border-white/10">
        <button
          type="button"
          onClick={() => navigateTo("dashboard")}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#06B6D4] text-white shadow-md shadow-indigo-500/25">
            <PieChartIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <span className="block font-display text-base font-bold tracking-tight text-slate-950 dark:text-white">
              SmartSpend AI
            </span>
            <span className="block font-mono text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
              INR Finance Suite
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Sidebar Navigation */}
      <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3.5 py-4">
        {SIDEBAR_NAV.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              aria-current={active ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                active
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-lg shadow-indigo-500/25"
                  : "text-slate-700 hover:bg-white/75 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/8 dark:hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-white" : "text-slate-500 dark:text-slate-400"
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}

        {/* Workspace Tools */}
        <div className="mt-5 border-t border-slate-200/60 pt-4 dark:border-white/10">
          <p className="px-3.5 pb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Workspace Tools
          </p>
          <button
            type="button"
            onClick={() => navigateTo("picture-editor")}
            aria-current={activeTab === "picture-editor" ? "page" : undefined}
            className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === "picture-editor"
                ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-lg shadow-indigo-500/25"
                : "text-slate-700 hover:bg-white/75 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/8 dark:hover:text-white"
            }`}
          >
            <ImageIcon
              className={`h-4 w-4 shrink-0 ${
                activeTab === "picture-editor" ? "text-white" : "text-slate-500 dark:text-slate-400"
              }`}
              aria-hidden="true"
            />
            <span>Picture Editor</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setShowCover(true);
            }}
            className="mt-0.5 flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-white/75 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/8 dark:hover:text-white whitespace-nowrap"
          >
            <GraduationCap className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>Project Cover</span>
          </button>
          <PWAInstallButton
            variant="sidebar"
            onInstalled={() => showToast("SmartSpend AI installed!")}
            onLauncherDownloaded={() => showToast("App launcher downloaded (SmartSpend-AI-App.html).")}
          />
        </div>
      </nav>

      {/* Sidebar Account & Cloud Sync Footer */}
      <div className="space-y-2 border-t border-slate-200/60 p-3.5 dark:border-white/10">
        {authUser ? (
          <div className="glass-row flex items-center gap-2 rounded-2xl p-2">
            <button
              type="button"
              onClick={() => navigateTo("settings")}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={preferences.displayName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-white/20"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] font-display text-xs font-bold text-white">
                  {getInitials(preferences.displayName)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                  {preferences.displayName}
                </p>
                <p className="flex items-center gap-1 truncate font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                  <Cloud className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{cloudSynced ? "Cloud Synced" : "Syncing..."}</span>
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={authBusy}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={authBusy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-3 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{authBusy ? "Signing in..." : "Sign in for Cloud Sync"}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo("settings")}
              className="glass-row flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-all"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] font-display text-xs font-bold text-white">
                {getInitials(preferences.displayName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-950 dark:text-white">
                  {preferences.displayName}
                </p>
                <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {preferences.roleLabel}
                </p>
              </div>
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="glass-grid-bg flex min-h-screen text-slate-900 dark:text-slate-100">
      {/* Desktop Floating Frosted Sidebar */}
      <aside className="hidden w-[272px] shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen lg:p-4 lg:pr-0">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar navigation"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Workspace Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Floating Frosted Glass Header */}
        <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6 lg:px-8 lg:pt-4">
          <div className="glass-chrome mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 rounded-[22px] border px-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open sidebar navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/10 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {summary.monthLabel} · INR (₹)
                </p>
                <h1 className="truncate font-display text-base font-bold tracking-tight text-slate-950 dark:text-white sm:text-lg">
                  {activeHeader.title}
                </h1>
              </div>
            </div>

            {/* Interactive Frosted Search Pill (Reference Header Pattern) */}
            <form
              onSubmit={handleGlobalSearchSubmit}
              className="relative hidden max-w-xs flex-1 md:block lg:max-w-sm"
            >
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Find merchant, category, or UPI..."
                aria-label="Search transactions globally"
                className="glass-input w-full rounded-full py-2 pl-10 pr-8 text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-all dark:text-white dark:placeholder:text-slate-400"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch("")}
                  aria-label="Clear global search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            <div className="flex shrink-0 items-center gap-2">
              {!authUser && (
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  disabled={authBusy}
                  className="glass-row hidden h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-slate-800 transition-all dark:text-slate-100 sm:inline-flex whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>{authBusy ? "Signing in..." : "Sign in"}</span>
                </button>
              )}

              <PWAInstallButton
                variant="header"
                onInstalled={() => showToast("SmartSpend AI installed!")}
                onLauncherDownloaded={() =>
                  showToast("App launcher downloaded (SmartSpend-AI-App.html).")
                }
              />

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                title={isDark ? "Switch to light mode" : "Switch to dark mode"}
                className="glass-row flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition-all dark:text-slate-200"
              >
                {isDark ? (
                  <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                )}
              </button>

              {/* Notification Bell */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label={`Notifications (${notifications.length} active)`}
                  aria-expanded={notifOpen}
                  className="glass-row relative flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition-all dark:text-slate-200"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {notifications.length > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white shadow-sm">
                      {notifications.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="region"
                    aria-label="Active financial alerts"
                    className="glass-panel absolute right-0 mt-2.5 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl shadow-2xl"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-3 dark:border-white/10">
                      <span className="font-display text-xs font-semibold text-slate-950 dark:text-white">
                        Alerts &amp; Budget Notifications
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {notifications.length} active
                      </span>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-600 dark:text-slate-300">
                        <CheckCircle2
                          className="mx-auto mb-2 h-5 w-5 text-emerald-500"
                          aria-hidden="true"
                        />
                        All budgets and spending pace are within your thresholds.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => navigateTo(n.targetTab)}
                            className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-white/70 dark:hover:bg-white/6"
                          >
                            {n.severity === "danger" ? (
                              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white">
                                <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            ) : n.severity === "warning" ? (
                              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
                                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            ) : (
                              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-950 dark:text-white">
                                {n.title}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                {n.detail}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Primary Add Transaction Pill CTA */}
              <button
                type="button"
                onClick={openNewTransactionModal}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-4 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 whitespace-nowrap sm:text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Add Transaction</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
          <p className="mb-4 text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm">
            {activeHeader.subtitle}
          </p>

          {hydrating ? (
            <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
              <div className="glass-panel h-28 animate-pulse rounded-[24px]" />
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="glass-panel h-44 animate-pulse rounded-[24px]" />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="glass-panel h-80 animate-pulse rounded-[24px] lg:col-span-8" />
                <div className="glass-panel h-80 animate-pulse rounded-[24px] lg:col-span-4" />
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === "dashboard" && (
                  <DashboardView
                    transactions={transactions}
                    budgets={budgets}
                    summary={summary}
                    forecast={forecast}
                    healthScore={healthScore}
                    weeklySeries={weeklySeries}
                    monthlyHistory={monthlyHistory}
                    notifications={notifications}
                    insights={insights}
                    savingsGoal={preferences.savingsGoal}
                    budgetAlertThreshold={preferences.budgetAlertThreshold}
                    isDark={isDark}
                    onNavigate={navigateTo}
                    onAddTransaction={openNewTransactionModal}
                    onEditTransaction={openEditTransactionModal}
                    onRequestRemoveDemoData={() => setConfirmRemoveDemoOpen(true)}
                    onRestoreDemoData={handleRestoreDemoData}
                  />
                )}

                {activeTab === "transactions" && (
                  <TransactionsView
                    transactions={transactions}
                    demoCount={summary.demoCount}
                    externalSearch={globalSearch}
                    onExternalSearchChange={setGlobalSearch}
                    onAdd={openNewTransactionModal}
                    onEdit={openEditTransactionModal}
                    onDelete={handleDeleteTransaction}
                    onRemoveDemoData={handleRemoveDemoData}
                    onRestoreDemoData={handleRestoreDemoData}
                  />
                )}

                {activeTab === "budgets" && (
                  <BudgetsView
                    budgets={budgets}
                    summary={summary}
                    forecast={forecast}
                    budgetAlertThreshold={preferences.budgetAlertThreshold}
                    isDark={isDark}
                    onSaveBudgets={handleSaveBudgets}
                  />
                )}

                {activeTab === "insights" && (
                  <InsightsView
                    budgets={budgets}
                    summary={summary}
                    forecast={forecast}
                    insights={insights}
                    suggestions={suggestions}
                    weeklySeries={weeklySeries}
                    monthlyHistory={monthlyHistory}
                    isDark={isDark}
                    onAddTransaction={openNewTransactionModal}
                  />
                )}

                {activeTab === "assistant" && (
                  <AssistantView
                    transactions={transactions}
                    budgets={budgets}
                    summary={summary}
                    forecast={forecast}
                    healthScore={healthScore}
                    insights={insights}
                    suggestions={suggestions}
                    messages={chatMessages}
                    onMessagesChange={handleMessagesChange}
                    serverGeminiConfigured={serverCapabilities.geminiConfigured}
                  />
                )}

                {activeTab === "reports" && (
                  <ReportsView
                    transactions={transactions}
                    budgets={budgets}
                    summary={summary}
                    forecast={forecast}
                    healthScore={healthScore}
                    monthlyHistory={monthlyHistory}
                    insights={insights}
                    suggestions={suggestions}
                    isDark={isDark}
                  />
                )}

                {activeTab === "settings" && (
                  <SettingsView
                    preferences={preferences}
                    transactions={transactions}
                    budgets={budgets}
                    demoCount={summary.demoCount}
                    authUser={authUser}
                    authBusy={authBusy}
                    cloudSynced={cloudSynced}
                    onSignIn={() => void handleGoogleSignIn()}
                    onSignOut={() => void handleSignOut()}
                    onUpdatePreferences={handleUpdatePreferences}
                    onRemoveDemoData={handleRemoveDemoData}
                    onRestoreDemoData={handleRestoreDemoData}
                    onClearChat={() => {
                      handleMessagesChange([]);
                      showToast("AI Assistant chat cleared.");
                    }}
                    onResetAllData={handleResetAllData}
                    onNavigate={navigateTo}
                    onOpenProjectCover={() => setShowCover(true)}
                  />
                )}

                {activeTab === "picture-editor" && (
                  <PictureEditorView serverLiveAvailable={serverCapabilities.liveAvailable} />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        {/* Quiet Frosted Footer */}
        <footer className="mt-6 px-4 pb-5 sm:px-6 lg:px-8">
          <div className="glass-panel mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-2 rounded-2xl px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400 sm:flex-row">
            <span>
              {authUser
                ? "Synced in real time with Firebase Cloud Firestore."
                : "Stored locally in this browser · Sign in with Google for Cloud Firestore sync."}
            </span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Guru Nanak Dev Engineering College, Bidar · Department of CSE
            </span>
          </div>
        </footer>
      </div>

      {/* Floating AI Assistant Button */}
      {activeTab !== "assistant" && (
        <FloatingAssistantButton
          transactions={transactions}
          budgets={budgets}
          summary={summary}
          forecast={forecast}
          insights={insights}
          suggestions={suggestions}
          messages={chatMessages}
          onMessagesChange={handleMessagesChange}
          onExpandFullAssistant={() => navigateTo("assistant")}
        />
      )}

      {/* Add / Edit Transaction Modal */}
      <TransactionModal
        open={modalOpen}
        editingTransaction={editingTx}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
      />

      {/* Dashboard Sample Data Removal Confirm Dialog */}
      <ConfirmDialog
        open={confirmRemoveDemoOpen}
        title="Remove all sample data?"
        description={`Remove all ${summary.demoCount} sample INR records? Any transactions you added yourself will stay intact.`}
        confirmLabel="Remove Sample Data"
        tone="danger"
        onConfirm={() => {
          handleRemoveDemoData();
          setConfirmRemoveDemoOpen(false);
        }}
        onCancel={() => setConfirmRemoveDemoOpen(false)}
      />

      {/* Animated Frosted Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className={`fixed bottom-20 right-5 z-50 flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-sm font-medium shadow-2xl backdrop-blur-xl ${
              toast.tone === "error"
                ? "border-rose-300 bg-rose-50/95 text-rose-900 dark:border-rose-700 dark:bg-rose-950/95 dark:text-rose-100"
                : "border-indigo-400/30 bg-[#141736]/95 text-white"
            }`}
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                toast.tone === "error" ? "text-rose-600" : "text-cyan-300"
              }`}
              aria-hidden="true"
            />
            <span>{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Automatic PWA Install Banner & Offline Connectivity Indicator */}
      <PWAInstallBanner onInstalled={() => showToast("SmartSpend AI installed!")} />
      <OfflineIndicator />
    </div>
  );
}
