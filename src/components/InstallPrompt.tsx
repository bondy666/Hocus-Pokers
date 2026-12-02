import { useEffect, useState, useSyncExternalStore } from "react";
import {
  canPromptInstall,
  isAndroid,
  isInstalled,
  isInstalledOnDevice,
  isIos,
  promptInstall,
  subscribeInstallPrompt,
} from "../installPrompt.ts";

const DISMISSED_KEY = "hp-install-dismissed";

// A floating "Install app" button: a one-tap install on Android (or a short
// how-to if the browser does not offer one), and a how-to on iPhone/iPad. It never shows inside the installed app, and goes
// away once it's been dismissed or the app has been installed.
export default function InstallPrompt() {
  // Opening any page with ?install=1 forgets an earlier dismissal and shows the
  // button even if the app looks installed, so it can be checked on a device.
  const preview = new URLSearchParams(window.location.search).get("install") === "1";
  const androidReady = useSyncExternalStore(subscribeInstallPrompt, canPromptInstall);
  const [dismissed, setDismissed] = useState(() => {
    try {
      if (preview) localStorage.removeItem(DISMISSED_KEY);
      return localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [showHelp, setShowHelp] = useState(false);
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
  if (!preview && (dismissed || onDevice || isInstalled())) return null;
  if (!preview && !androidReady && !ios && !android) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      /* private browsing — it just offers again next visit */
    }
  };

  return (
    <div className="install-prompt">
      {showHelp && (
        <div className="install-help" role="dialog" aria-label="Install the app">
          <p>
            <strong>Add Hocus Pokers to your Home Screen</strong>
          </p>
          {ios ? (
            <ol>
              <li>
                Tap the <strong>Share</strong> button <span aria-hidden="true">⬆️</span> in Safari
                (bottom or top of the screen).
              </li>
              <li>
                Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
              </li>
            </ol>
          ) : (
            <ol>
              <li>
                Tap the browser menu <strong>⋮</strong> (top right in Chrome).
              </li>
              <li>
                Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>, then
                confirm.
              </li>
            </ol>
          )}
          <button type="button" className="install-help-close" onClick={() => setShowHelp(false)}>
            Got it
          </button>
        </div>
      )}
      <div className="install-bar">
        <button
          type="button"
          className="install-btn"
          onClick={() => (androidReady ? void promptInstall() : setShowHelp((v) => !v))}
        >
          📲 Install app
        </button>
        <button type="button" className="install-close" onClick={dismiss} aria-label="Hide install button">
          ✕
        </button>
      </div>
    </div>
  );
}
