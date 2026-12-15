import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Share,
  Smartphone,
  X,
} from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "header" | "sidebar" | "hero" | "card";
  onInstalled?: () => void;
  onLauncherDownloaded?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = "header",
  onInstalled,
  onLauncherDownloaded,
}) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install, downloadAppLauncher } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowGuide(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showGuide]);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onInstalled?.();
      }
      return;
    }
    setShowGuide(true);
  };

  const handleDownloadLauncher = () => {
    downloadAppLauncher();
    onLauncherDownloaded?.();
  };

  if (isInstalled && variant !== "card") {
    return null;
  }

  const guideModal = showGuide ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-guide-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setShowGuide(false);
      }}
    >
      <div className="glass-panel w-full max-w-md overflow-hidden rounded-[26px] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-sm">
              <Smartphone className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3
                id="pwa-install-guide-title"
                className="font-display text-base font-bold text-slate-950 dark:text-white"
              >
                Install SmartSpend AI App
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Works offline · Standalone app icon on mobile &amp; desktop
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label="Close install guide"
            className="glass-row flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm text-slate-600 dark:text-slate-300">
          {isIOS ? (
            <div className="glass-row space-y-2 rounded-2xl p-4">
              <p className="font-display text-xs font-bold text-slate-950 dark:text-white">
                Install on iPhone / iPad (Safari)
              </p>
              <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed">
                <li>
                  Tap the{" "}
                  <strong className="inline-flex items-center gap-1">
                    <Share className="h-3 w-3" /> Share
                  </strong>{" "}
                  button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> to install SmartSpend AI on your home screen.
                </li>
              </ol>
            </div>
          ) : (
            <div className="glass-row space-y-2 rounded-2xl p-4">
              <p className="font-display text-xs font-bold text-slate-950 dark:text-white">
                {isInIframe
                  ? "Open in Full Browser Tab for One-Tap Install"
                  : "Install on Android, Windows, or macOS"}
              </p>
              <p className="text-xs leading-relaxed">
                {isInIframe
                  ? "Browsers only allow one-tap app installation outside an embedded preview frame. Open SmartSpend AI in its own browser tab, then tap Install App or the install icon in your address bar."
                  : "Click the Install icon in Chrome or Edge's address bar (or open Browser Menu → Install App / Add to Home Screen) to download SmartSpend AI as a standalone app."}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            {isInIframe && (
              <a
                href={typeof window !== "undefined" ? window.location.href : "/"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Full App Tab to Install</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleDownloadLauncher}
              className="glass-row inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <Download className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span>Download App Launcher File (.html)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  if (variant === "card") {
    return (
      <>
        <section className="glass-panel rounded-[24px] p-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Installable App &amp; Offline Support
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            SmartSpend AI is a Progressive Web App (PWA). Install it on Android, iOS, Windows, or
            macOS for full-screen standalone launch and offline ledger access.
          </p>

          {isInstalled ? (
            <div className="glass-row mt-4 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Installed and running in standalone app mode.</span>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isInstallable ? "Install SmartSpend App" : "Install App"}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadLauncher}
                className="glass-row inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Download Launcher (.html)</span>
              </button>
            </div>
          )}
        </section>
        {guideModal}
      </>
    );
  }

  if (variant === "sidebar") {
    return (
      <>
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="mt-0.5 flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-indigo-700 transition-colors hover:bg-white/75 dark:text-cyan-300 dark:hover:bg-white/8 whitespace-nowrap"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
        {guideModal}
      </>
    );
  }

  if (variant === "hero") {
    return (
      <>
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="glass-row inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-indigo-700 transition-all hover:text-indigo-800 dark:text-cyan-300 whitespace-nowrap"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Install App</span>
        </button>
        {guideModal}
      </>
    );
  }

  // Default: compact top header frosted pill
  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label="Install SmartSpend AI App"
        title="Install SmartSpend AI App"
        className="glass-row inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-slate-800 transition-all hover:text-indigo-700 dark:text-slate-100 whitespace-nowrap"
      >
        <Download className="h-4 w-4 text-indigo-600 dark:text-cyan-300" aria-hidden="true" />
        <span className="hidden md:inline">Install App</span>
      </button>
      {guideModal}
    </>
  );
};

export const PWAInstallBanner: React.FC<{ onInstalled?: () => void }> = ({ onInstalled }) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled || !isInstallable || dismissed) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Install SmartSpend AI application"
      className="holo-dark-prism-wrap fixed bottom-5 left-5 z-40 max-w-sm"
    >
      <div className="holo-dark-prism flex items-center gap-3 p-3.5 text-white">
        <img
          src="/pwa-192x192.png"
          alt="SmartSpend AI icon"
          className="h-10 w-10 shrink-0 rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xs font-bold text-white">Install SmartSpend AI</p>
          <p className="text-[11px] text-slate-300">
            Add to your device for instant offline access.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            const ok = await install();
            if (ok) onInstalled?.();
          }}
          className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-slate-950 transition-transform hover:scale-105 whitespace-nowrap"
        >
          Install
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install banner"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
