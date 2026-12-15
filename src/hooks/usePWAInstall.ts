import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let cachedPromptEvent: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    cachedPromptEvent = e as BeforeInstallPromptEvent;
    promptListeners.forEach((fn) => fn());
  });
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => cachedPromptEvent
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    const syncPrompt = () => {
      setDeferredPrompt(cachedPromptEvent);
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      cachedPromptEvent = e as BeforeInstallPromptEvent;
      setDeferredPrompt(cachedPromptEvent);
    };

    const handleAppInstalled = () => {
      cachedPromptEvent = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
      promptListeners.forEach((fn) => fn());
    };

    promptListeners.add(syncPrompt);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      promptListeners.delete(syncPrompt);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = deferredPrompt ?? cachedPromptEvent;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "accepted") {
      cachedPromptEvent = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
      promptListeners.forEach((fn) => fn());
      return true;
    }
    return false;
  };

  const downloadAppLauncher = () => {
    const appUrl = window.location.origin + "/";
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="refresh" content="0;url=${appUrl}" />
  <title>SmartSpend AI — Launch App</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0B1630; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; padding: 24px; }
    .card { max-width: 420px; width: 100%; background: #111F44; border: 1px solid rgba(255,255,255,0.12); border-radius: 16px; padding: 28px; text-align: center; }
    a { display: inline-block; margin-top: 16px; padding: 12px 20px; border-radius: 12px; background: #0d9488; color: #fff; font-weight: 600; text-decoration: none; }
    p { color: #cbd5e1; font-size: 14px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1 style="margin:0 0 8px;font-size:20px;">SmartSpend AI</h1>
    <p>Opening your AI-Based Expense Tracker app. Once opened in Chrome, Edge, or Safari, use <strong>Install App</strong> or <strong>Add to Home Screen</strong> to pin it to your device.</p>
    <a href="${appUrl}">Open SmartSpend AI</a>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "SmartSpend-AI-App.html";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isInIframe,
    install,
    downloadAppLauncher,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}
