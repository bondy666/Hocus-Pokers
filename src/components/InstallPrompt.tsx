import { useEffect, useState, useSyncExternalStore } from "react";
import {
  canPromptInstall,
  isAndroid,
  isInAppBrowser,
  isInstalled,
  isInstalledOnDevice,
  isIos,
  promptInstall,
  subscribeInstallPrompt,
} from "../installPrompt.ts";

const DISMISSED_KEY = "hp-install-dismissed";

// A floating "Install app" button. One tap on Android where the browser offers
// it; otherwise a short how-to for the browser menu (Android) or Share button
// (iPhone/iPad). Links opened from WhatsApp and similar land in a mini browser
// that can't install anything, so there it says to open the page in the real
// browser instead. It never shows inside the installed app, and goes away once
// it's been dismissed or the app has been installed.
export default function InstallPrompt() {
  // Opening any page with ?install=1 forgets an earlier dismissal and shows the
  // button even if the app looks installed, so it can be checked on a device.
  const preview = new URLSearchParams(window.location.search).get("install") === "1";
  const androidReady = useSyncExternalStore(subscribeInstallPrompt, canPromptInstall);
  // Whether ✕ had been tapped before this visit (reported in preview mode).
  const [wasDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [dismissed, setDismissed] = useState(() => {
    if (!preview) return wasDismissed;
    try {
      localStorage.removeItem(DISMISSED_KEY);
    } catch {
      /* nothing to forget */
    }
    return false;
  });
  const [showHelp, setShowHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [onDevice, setOnDevice] = useState(false);

  // Already installed on this phone but opened in the browser: hide the button.
  useEffect(() => {
    let active = true;
    void isInstalledOnDevice().then((v) => active && setOnDevice(v));
    return () => {
      active = false;
    };
  }, []);

  const ios = isIos();
  const android = isAndroid();
  const inApp = isInAppBrowser();
  if (!preview && (dismissed || onDevice || isInstalled())) return null;
  if (!preview && !androidReady && !ios && !android && !inApp) return null;

  // In preview mode, say why the button would normally be hidden.
  const hiddenBecause = [
    wasDismissed && "✕ had been tapped on this browser before (now reset)",
    onDevice && "the browser says the app is already installed on this device",
    isInstalled() && "this is running as the installed app",
    !androidReady && !ios && !android && !inApp && "this browser doesn’t support installing",
  ].filter(Boolean);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      /* private browsing — it just offers again next visit */
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/`);
      setCopied(true);
    } catch {
      window.prompt("Copy this address into your browser:", `${window.location.origin}/`);
    }
  };

  const onInstallClick = () => {
    if (androidReady && !inApp) void promptInstall();
    else setShowHelp((v) => !v);
  };

  return (
    <div className="install-prompt">
      {showHelp && (
        <div className="install-help" role="dialog" aria-label="Install the app">
          {inApp ? (
            <>
              <p>
                <strong>Open this in your browser first</strong>
              </p>
              <p>
                This page is open inside another app, which can't install it. Open it in{" "}
                {ios ? "Safari" : "Chrome"} instead, then tap Install app again.
              </p>
              <ol>
                <li>
                  Tap the menu (<strong>⋮</strong> or <strong>⋯</strong>) or the compass icon.
                </li>
                <li>
                  Choose <strong>Open in {ios ? "Safari" : "Chrome"}</strong> (or{" "}
                  <strong>Open in browser</strong>).
                </li>
              </ol>
              <button type="button" className="install-help-copy" onClick={() => void copyLink()}>
                {copied ? "✓ Link copied" : "Copy link"}
              </button>
            </>
          ) : (
            <>
              <p>
                <strong>Add Hocus Pokers to your Home Screen</strong>
              </p>
              {ios ? (
                <ol>
                  <li>
                    Tap the <strong>Share</strong> button <span aria-hidden="true">⬆️</span> in your
                    browser (in Safari it's at the bottom or top of the screen).
                  </li>
                  <li>
                    Scroll to <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </li>
                </ol>
              ) : (
                <ol>
                  <li>
                    Tap the browser menu (<strong>⋮</strong> in Chrome or Edge, <strong>☰</strong> in
                    Samsung Internet).
                  </li>
                  <li>
                    Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>, then
                    confirm.
                  </li>
                </ol>
              )}
            </>
          )}
          <button type="button" className="install-help-close" onClick={() => setShowHelp(false)}>
            Got it
          </button>
        </div>
      )}
      {preview && (
        <p className="install-diag">
          {hiddenBecause.length
            ? `Normally hidden: ${hiddenBecause.join("; ")}.`
            : "Normally shown here."}{" "}
          {androidReady ? "One-tap install available." : "No one-tap install offered."}
          {inApp && " Opened inside another app."}
        </p>
      )}
      <div className="install-bar">
        <button type="button" className="install-btn" onClick={onInstallClick}>
          📲 Install app
        </button>
        <button type="button" className="install-close" onClick={dismiss} aria-label="Hide install button">
          ✕
        </button>
      </div>
    </div>
  );
}
