import React from "react";
import {
  ArrowRight,
  ChevronRight,
  Cloud,
  GraduationCap,
  HardDrive,
  LogIn,
  Moon,
  PieChart as PieChartIcon,
  Sparkles,
  Sun,
  UserCheck,
  Users,
} from "lucide-react";
import type { User } from "firebase/auth";
import type {
  BudgetConfig,
  ForecastResult,
  MonthlySummary,
  NavTab,
} from "../types/finance";
import { formatCurrency } from "../lib/analytics";
import { PWAInstallButton } from "./PWAInstallButton";

interface LandingCoverViewProps {
  summary: MonthlySummary;
  budgets: BudgetConfig;
  forecast: ForecastResult;
  theme: "light" | "dark";
  authUser: User | null;
  authBusy: boolean;
  onSignIn: () => void;
  onToggleTheme: () => void;
  onLaunchApp: (initialTab?: NavTab) => void;
}

const CANDIDATES = [
  { index: "01", name: "Rishikesh Reddy", usn: "3GN24CS115" },
  { index: "02", name: "Prabhu", usn: "3GN24CS102" },
  { index: "03", name: "Reshma", usn: "3GN24CS114" },
  { index: "04", name: "Megha", usn: "3GN24CS063" },
];

const QUICK_MODULES: Array<{ tab: NavTab; label: string; detail: string; dotClass: string }> = [
  {
    tab: "dashboard",
    label: "Dashboard & Virtual Cards",
    detail: "Balance, holographic accounts & live spending cap",
    dotClass: "bg-indigo-600",
  },
  {
    tab: "transactions",
    label: "Transactions Ledger",
    detail: "Search, date filters, receipts & CSV export",
    dotClass: "bg-cyan-500",
  },
  {
    tab: "budgets",
    label: "Budget Management",
    detail: "Monthly & category limits with spending alerts",
    dotClass: "bg-rose-500",
  },
  {
    tab: "insights",
    label: "AI Insights & Analytics",
    detail: "Expense predictions, anomaly detection & savings",
    dotClass: "bg-violet-600",
  },
  {
    tab: "reports",
    label: "Monthly Financial Reports",
    detail: "AI executive summary, print/PDF & CSV reports",
    dotClass: "bg-emerald-500",
  },
];

function MiniChipSvg() {
  return (
    <svg
      width="30"
      height="22"
      viewBox="0 0 34 24"
      fill="none"
      aria-hidden="true"
      className="opacity-90"
    >
      <rect
        x="0.75"
        y="0.75"
        width="32.5"
        height="22.5"
        rx="4.25"
        fill="rgba(255,255,255,0.28)"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.2"
      />
      <path d="M11 1V23M23 1V23M1 8.5H11M23 8.5H33M1 15.5H11M23 15.5H33" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
    </svg>
  );
}

export function LandingCoverView({
  summary,
  budgets,
  forecast,
  theme,
  authUser,
  authBusy,
  onSignIn,
  onToggleTheme,
  onLaunchApp,
}: LandingCoverViewProps) {
  return (
    <div className="glass-grid-bg flex min-h-screen flex-col text-slate-900 dark:text-slate-100">
      {/* Floating Frosted Top Header */}
      <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6 lg:px-8 lg:pt-4">
        <div className="glass-chrome mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 rounded-[22px] border px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onLaunchApp("dashboard")}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#06B6D4] text-white shadow-md shadow-indigo-500/25">
              <PieChartIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white">
              SmartSpend AI
            </span>
          </button>

          <nav
            aria-label="Application sections"
            className="hidden items-center gap-1.5 text-sm font-medium md:flex"
          >
            {(
              [
                { tab: "dashboard", label: "Dashboard" },
                { tab: "transactions", label: "Transactions" },
                { tab: "budgets", label: "Budgets" },
                { tab: "insights", label: "AI Insights" },
                { tab: "reports", label: "Reports" },
              ] as const
            ).map((mod) => (
              <button
                key={mod.tab}
                type="button"
                onClick={() => onLaunchApp(mod.tab)}
                className="rounded-full px-3.5 py-1.5 text-slate-700 transition-colors hover:bg-white/80 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                {mod.label}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="glass-row flex h-10 w-10 items-center justify-center rounded-full text-slate-700 dark:text-slate-200"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onLaunchApp("dashboard")}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-4 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 whitespace-nowrap shrink-0"
            >
              <span>Open Platform</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Frosted Glass Institutional Showcase Hero */}
        <section className="glass-panel rounded-[28px] p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-indigo-200/80 bg-white/80 px-4 py-2 text-xs font-semibold text-indigo-800 shadow-xs dark:border-indigo-500/30 dark:bg-indigo-950/50 dark:text-indigo-200">
                <GraduationCap className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
                <span>Guru Nanak Dev Engineering College, Bidar</span>
              </div>
              <p className="mt-2.5 pl-1 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Department of Computer Science and Engineering
              </p>

              <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:leading-[1.08]">
                AI Based Expense Tracker
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                SmartSpend AI is a modern Indian Rupee (₹) financial intelligence platform combining
                live budget cards, predictive month-end forecasting, anomaly detection, real-time
                Cloud Firestore sync, and a grounded AI financial assistant.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchApp("dashboard")}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition-all hover:brightness-110 whitespace-nowrap"
                >
                  <span>Launch SmartSpend AI</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchApp("assistant")}
                  className="glass-row inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-slate-800 transition-all dark:text-white whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>Open AI Assistant</span>
                </button>
                {!authUser && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={authBusy}
                    className="glass-row inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-indigo-700 transition-all disabled:opacity-60 dark:text-indigo-300 whitespace-nowrap"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>{authBusy ? "Signing in..." : "Sign in with Google"}</span>
                  </button>
                )}
                <PWAInstallButton variant="hero" />
              </div>
            </div>

            {/* Holographic Live INR Card Stack (Signature Visual from Reference) */}
            <div className="space-y-3.5 lg:col-span-5">
              <button
                type="button"
                onClick={() => onLaunchApp("dashboard")}
                className="holo-card-base holo-card-2 group block w-full rounded-[22px] p-5 text-left text-white transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="relative z-10 flex items-center justify-between">
                  <span className="font-display text-sm font-semibold tracking-tight text-white/95">
                    Personal Balance
                  </span>
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-indigo-950 shadow-xs">
                    Active
                  </span>
                </div>
                <div className="relative z-10 mt-4 flex items-center justify-between">
                  <MiniChipSvg />
                  <div className="flex items-center" aria-hidden="true">
                    <span className="h-5 w-5 rounded-full bg-rose-500/90" />
                    <span className="-ml-2 h-5 w-5 rounded-full bg-amber-400/90" />
                  </div>
                </div>
                <div className="relative z-10 mt-4 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-white/80">Cumulative Net Balance</p>
                    <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-white drop-shadow-xs">
                      {formatCurrency(summary.totalBalance)}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-medium text-white/90">
                    {summary.monthLabel}
                  </span>
                </div>
              </button>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onLaunchApp("budgets")}
                  className="holo-card-base holo-card-1 block rounded-[20px] p-4 text-left text-slate-950 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <p className="relative z-10 text-[11px] font-semibold text-slate-900/80">
                    Monthly Budget Used
                  </p>
                  <p className="relative z-10 mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-950">
                    {Math.round(summary.monthlyBudgetPercentUsed)}%
                  </p>
                  <p className="relative z-10 mt-1 font-mono text-[11px] font-medium tabular-nums text-slate-900/75">
                    Cap {formatCurrency(budgets.monthlyLimit)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchApp("insights")}
                  className="holo-dark-prism-wrap block text-left transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="holo-dark-prism h-full p-4 text-white">
                    <p className="text-[11px] font-medium text-cyan-200">AI Month-End Est.</p>
                    <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-white">
                      {forecast.isReliable && forecast.monthlyEstimate !== null
                        ? formatCurrency(forecast.monthlyEstimate)
                        : "Needs history"}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-300">Predictive pace →</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom 3-Column Frosted Academic Dossier Row */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Candidates 2x2 Grid */}
          <div className="glass-panel rounded-[24px] p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-slate-950 dark:text-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h2 className="font-display text-base font-semibold">Project Candidates</h2>
              </div>
              <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                4 Team Members
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CANDIDATES.map((member) => (
                <div key={member.usn} className="glass-row rounded-2xl px-4 py-3.5">
                  <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {member.index} · Candidate
                  </p>
                  <p className="mt-1 font-display text-sm font-bold text-slate-950 dark:text-white">
                    {member.name}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">
                    {member.usn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Project Guide Card */}
          <div className="glass-panel flex flex-col justify-between rounded-[24px] p-6 lg:col-span-3">
            <div>
              <div className="flex items-center gap-2 text-slate-950 dark:text-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-600/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h2 className="font-display text-base font-semibold">Project Guide</h2>
              </div>
              <p className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Gururaj Surampalli
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Department of Computer Science and Engineering · Guru Nanak Dev Engineering
                College, Bidar
              </p>
            </div>

            <div className="glass-row mt-6 rounded-2xl p-3.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                {authUser ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                    <span>Cloud Firestore Active</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span>Cloud Firestore + Offline Ready</span>
                  </>
                )}
              </div>
              <p className="mt-1 leading-relaxed">
                All amounts formatted in Indian Rupees (₹). Sign in with Google to sync across devices.
              </p>
            </div>
          </div>

          {/* Interactive Module Launcher (Glossy Recessed Rows like Reference Image) */}
          <div className="glass-panel rounded-[24px] p-6 lg:col-span-4">
            <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
              Explore Modules
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Jump directly to any view of the platform
            </p>
            <div className="mt-4 space-y-2">
              {QUICK_MODULES.map((mod) => (
                <button
                  key={mod.tab}
                  type="button"
                  onClick={() => onLaunchApp(mod.tab)}
                  className="glass-row group flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${mod.dotClass}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-300">
                        {mod.label}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {mod.detail}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-300"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="px-4 pb-5 sm:px-6 lg:px-8">
        <div className="glass-panel mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-2 rounded-2xl px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400 sm:flex-row">
          <span>Guru Nanak Dev Engineering College, Bidar · Department of CSE</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            AI Based Expense Tracker (SmartSpend AI)
          </span>
        </div>
      </footer>
    </div>
  );
}
