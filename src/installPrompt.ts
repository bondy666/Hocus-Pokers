// Android/Chrome fires `beforeinstallprompt` once, often before any component
// has mounted, so it's captured here at start-up and handed on when asked.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function captureInstallPrompt(): void {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep the event so our own button can trigger it
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

export const subscribeInstallPrompt = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const canPromptInstall = (): boolean => deferred !== null;

export async function promptInstall(): Promise<void> {
  const ev = deferred;
  if (!ev) return;
  deferred = null; // an event can only be used once
  await ev.prompt();
  await ev.userChoice.catch(() => undefined);
  notify();
}

/** True when the site is already running as an installed app. */
export const isInstalled = (): boolean =>
  window.matchMedia("(display-mode: standalone)").matches ||
  window.matchMedia("(display-mode: fullscreen)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Android phones and tablets. */
export const isAndroid = (): boolean => /Android/i.test(navigator.userAgent);

/**
 * Chrome can say whether this site is installed as an app on the device even
 * when it is being viewed in the browser (needs `related_applications` in the
 * manifest). Resolves false where the browser cannot tell.
 */
export async function isInstalledOnDevice(): Promise<boolean> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
  try {
    return ((await nav.getInstalledRelatedApps?.()) ?? []).length > 0;
  } catch {
    return false;
  }
}

/** iPhone/iPad, which can only install via Share → Add to Home Screen. */
export const isIos = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/**
 * WhatsApp, Facebook, Instagram and similar open links in a mini browser that
 * cannot install apps. Spotted by their user agents, and (on Android, where
 * they are Chrome Custom Tabs) by a referrer naming the app that opened us.
 */
export const isInAppBrowser = (): boolean => {
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|Instagram|WhatsApp|Snapchat|MicroMessenger|; wv\)/i.test(ua)) return true;
  // Real iOS browsers (Safari, Chrome, Firefox...) include "Safari/"; web views don't.
  if (isIos() && !/Safari\//.test(ua)) return true;
  return document.referrer.startsWith("android-app://");
};
