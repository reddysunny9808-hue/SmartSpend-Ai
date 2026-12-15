import React from "react";
import { AlertTriangle, ExternalLink, RefreshCw } from "lucide-react";
import { FIREBASE_PROJECT_ID, FIRESTORE_DATABASE_ID } from "../lib/firebase";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: "",
      isQuotaError: false,
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let rawMessage = error.message || "An unexpected error occurred.";
    try {
      const parsed = JSON.parse(rawMessage) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === "string") {
        rawMessage = parsed.error;
      }
    } catch {
      // plain error string
    }

    const lower = rawMessage.toLowerCase();
    const isQuotaError = lower.includes("quota exceeded") || lower.includes("resource-exhausted");
    const isPermissionError = lower.includes("permission") || lower.includes("insufficient");

    return {
      hasError: true,
      message: rawMessage,
      isQuotaError,
      isPermissionError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("SmartSpend AI ErrorBoundary:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`;

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] p-6 text-slate-900 dark:bg-[#090e1a] dark:text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                {this.state.isQuotaError
                  ? "Database Daily Quota Reached"
                  : this.state.isPermissionError
                    ? "Database Access Restricted"
                    : "Something went wrong"}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                SmartSpend AI recovered safely without losing local data.
              </p>
            </div>
          </div>

          <p className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            {this.state.isQuotaError
              ? "Firestore free-tier daily quota has been reached and resets at midnight Pacific time. You can continue tomorrow or review plan limits in the Firebase console."
              : this.state.isPermissionError
                ? "Please sign in with a verified Google account to read or write your private cloud financial ledger."
                : this.state.message}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
            {this.state.isQuotaError && (
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span>Open Firebase Console</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reload SmartSpend AI</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
