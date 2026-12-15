import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Cloud,
  Download,
  GraduationCap,
  HardDrive,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import type {
  BudgetConfig,
  NavTab,
  Transaction,
  UserPreferences,
} from "../types/finance";
import { ConfirmDialog } from "./ConfirmDialog";
import { PWAInstallButton } from "./PWAInstallButton";

interface SettingsViewProps {
  preferences: UserPreferences;
  transactions: Transaction[];
  budgets: BudgetConfig;
  demoCount: number;
  authUser: FirebaseUser | null;
  authBusy: boolean;
  cloudSynced: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdatePreferences: (next: UserPreferences) => void;
  onRemoveDemoData: () => void;
  onRestoreDemoData: () => void;
  onClearChat: () => void;
  onResetAllData: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenProjectCover: () => void;
}

export function SettingsView({
  preferences,
  transactions,
  budgets,
  demoCount,
  authUser,
  authBusy,
  cloudSynced,
  onSignIn,
  onSignOut,
  onUpdatePreferences,
  onRemoveDemoData,
  onRestoreDemoData,
  onClearChat,
  onResetAllData,
  onNavigate,
  onOpenProjectCover,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(preferences.displayName);
  const [roleLabel, setRoleLabel] = useState(preferences.roleLabel);
  const [savingsGoal, setSavingsGoal] = useState(String(preferences.savingsGoal));
  const [alertThreshold, setAlertThreshold] = useState(String(preferences.budgetAlertThreshold));
  const [savedBanner, setSavedBanner] = useState(false);

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmRemoveDemoOpen, setConfirmRemoveDemoOpen] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedGoal = Number(savingsGoal);
    const parsedThreshold = Number(alertThreshold);
    onUpdatePreferences({
      ...preferences,
      displayName: displayName.trim() || "SmartSpend User",
      roleLabel: roleLabel.trim() || "Personal Finance",
      savingsGoal:
        Number.isFinite(parsedGoal) && parsedGoal > 0 ? Math.round(parsedGoal) : preferences.savingsGoal,
      budgetAlertThreshold:
        Number.isFinite(parsedThreshold) && parsedThreshold >= 50 && parsedThreshold <= 100
          ? Math.round(parsedThreshold)
          : preferences.budgetAlertThreshold,
    });
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3000);
  };

  const handleExportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      currency: "INR",
      preferences,
      budgets,
      transactions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartspend-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Appearance + Profile & Goals */}
      <div className="space-y-6 lg:col-span-7">
        {/* Theme Selector */}
        <section className="glass-panel rounded-[24px] p-6">
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
            Appearance &amp; Theme
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Switch seamlessly between frosted glass Light Mode and obsidian indigo Dark Mode.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onUpdatePreferences({ ...preferences, theme: "light" })}
              aria-pressed={preferences.theme === "light"}
              className={`flex items-center gap-3 rounded-2xl p-4 text-left transition-all ${
                preferences.theme === "light"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-md shadow-indigo-500/25"
                  : "glass-row text-slate-700 dark:text-slate-200"
              }`}
            >
              <Sun
                className={`h-5 w-5 shrink-0 ${
                  preferences.theme === "light" ? "text-amber-300" : "text-amber-500"
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold">Light Mode</p>
                <p
                  className={`text-xs ${
                    preferences.theme === "light"
                      ? "text-white/80"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  Frosted architectural grid
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onUpdatePreferences({ ...preferences, theme: "dark" })}
              aria-pressed={preferences.theme === "dark"}
              className={`flex items-center gap-3 rounded-2xl p-4 text-left transition-all ${
                preferences.theme === "dark"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-md shadow-indigo-500/25"
                  : "glass-row text-slate-700 dark:text-slate-200"
              }`}
            >
              <Moon
                className={`h-5 w-5 shrink-0 ${
                  preferences.theme === "dark" ? "text-cyan-300" : "text-indigo-500"
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold">Dark Mode</p>
                <p
                  className={`text-xs ${
                    preferences.theme === "dark"
                      ? "text-white/80"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  Obsidian glass low-glare
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Profile & Financial Goals */}
        <form onSubmit={handleSaveProfile} className="glass-panel rounded-[24px] p-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Profile &amp; Financial Targets
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Personalize your sidebar profile, monthly savings goal, and budget alert threshold.
          </p>

          {savedBanner && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Preferences saved cleanly.</span>
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pref-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Display Name
              </label>
              <input
                id="pref-name"
                type="text"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="glass-input mt-1.5 w-full rounded-2xl px-3.5 py-2 text-sm text-slate-950 outline-none dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="pref-role"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Subtitle / USN / Role
              </label>
              <input
                id="pref-role"
                type="text"
                maxLength={60}
                value={roleLabel}
                onChange={(e) => setRoleLabel(e.target.value)}
                className="glass-input mt-1.5 w-full rounded-2xl px-3.5 py-2 text-sm text-slate-950 outline-none dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="pref-savings-goal"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Monthly Savings Goal (₹)
              </label>
              <input
                id="pref-savings-goal"
                type="number"
                min="500"
                step="500"
                value={savingsGoal}
                onChange={(e) => setSavingsGoal(e.target.value)}
                className="glass-input mt-1.5 w-full rounded-2xl px-3.5 py-2 font-mono text-sm tabular-nums text-slate-950 outline-none dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="pref-threshold"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Budget Warning Threshold (%)
              </label>
              <input
                id="pref-threshold"
                type="number"
                min="50"
                max="100"
                step="5"
                value={alertThreshold}
                onChange={(e) => setAlertThreshold(e.target.value)}
                className="glass-input mt-1.5 w-full rounded-2xl px-3.5 py-2 font-mono text-sm tabular-nums text-slate-950 outline-none dark:text-white"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              Save Preferences
            </button>
          </div>
        </form>
      </div>

      {/* Right: Cloud Database, App Install, Data & Academic Links */}
      <div className="space-y-6 lg:col-span-5">
        {/* Cloud Database & Account Card */}
        <section className="glass-panel rounded-[24px] p-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Cloud Database &amp; Account
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {authUser
              ? "Your transactions, budgets, preferences, and AI assistant messages are synced privately in Firebase Cloud Firestore."
              : "Sign in with Google to persist your SmartSpend AI ledger in Firebase Cloud Firestore and access it across devices."}
          </p>

          {authUser ? (
            <div className="mt-4 space-y-3">
              <div className="glass-row flex items-center gap-3 rounded-2xl p-3">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || "User"}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] font-display text-xs font-bold text-white">
                    {(authUser.displayName || "U").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-950 dark:text-white">
                    {authUser.displayName || "Signed-in User"}
                  </p>
                  <p className="truncate font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                    {authUser.email} · {cloudSynced ? "Cloud Synced" : "Connecting..."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                className="glass-row inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{authBusy ? "Signing out..." : "Sign Out"}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{authBusy ? "Signing in..." : "Sign in with Google"}</span>
            </button>
          )}
        </section>

        <PWAInstallButton variant="card" />

        <section className="glass-panel rounded-[24px] p-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Storage &amp; Data Controls
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {authUser
              ? "Active storage: Firebase Cloud Firestore (receipt photo previews cached locally). Export a full JSON backup anytime."
              : "Active storage: Browser localStorage. Sign in with Google above to sync your ledger to Firebase Cloud Firestore."}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div className="glass-row rounded-2xl p-3">
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Stored transactions</dt>
              <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-950 dark:text-white">
                {transactions.length}
              </dd>
            </div>
            <div className="glass-row rounded-2xl p-3">
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Sample entries</dt>
              <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-950 dark:text-white">
                {demoCount}
              </dd>
            </div>
          </dl>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={handleExportJsonBackup}
              className="glass-row flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <span>Download JSON Backup</span>
              <Download className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            </button>

            {demoCount > 0 ? (
              <button
                type="button"
                onClick={() => setConfirmRemoveDemoOpen(true)}
                className="glass-row flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <span>Remove {demoCount} Sample Records</span>
                <Trash2 className="h-4 w-4 text-amber-500" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onRestoreDemoData}
                className="glass-row flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <span>Restore Sample INR Data</span>
                <RotateCcw className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </button>
            )}

            <button
              type="button"
              onClick={onClearChat}
              className="glass-row flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <span>Clear AI Assistant History</span>
              <Trash2 className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl border border-rose-300/80 bg-rose-50/80 px-4 py-2.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100/80 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <span>Reset All Workspace Data</span>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Project & Extra Tools */}
        <section className="glass-panel rounded-[24px] p-6">
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
            Academic Project &amp; Tools
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Guru Nanak Dev Engineering College, Bidar · Department of Computer Science and
            Engineering
          </p>
          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={onOpenProjectCover}
              className="glass-row group flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <span className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>View Academic Project Cover</span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("picture-editor")}
              className="glass-row group flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <span className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                <span>Open Live Receipt &amp; Picture Editor</span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmRemoveDemoOpen}
        title="Remove sample data?"
        description={`Remove all ${demoCount} sample INR records? Your own manually entered transactions will remain safe.`}
        confirmLabel="Remove Sample Data"
        tone="danger"
        onConfirm={() => {
          onRemoveDemoData();
          setConfirmRemoveDemoOpen(false);
        }}
        onCancel={() => setConfirmRemoveDemoOpen(false)}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset all SmartSpend AI data?"
        description="This clears all saved transactions, custom budgets, assistant chat history, and preferences, restoring the initial workspace."
        confirmLabel="Reset Everything"
        tone="danger"
        onConfirm={() => {
          onResetAllData();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
