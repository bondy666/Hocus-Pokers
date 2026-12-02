import { useState, useSyncExternalStore } from "react";
import {
  canPromptInstall,
  isInstalled,
  isIos,
  promptInstall,
  subscribeInstallPrompt,
} from "../installPrompt.ts";

const DISMISSED_KEY = "hp-install-dismissed";

// A floating "Install app" button: a one-tap install on Android, and a short
// how-to on iPhone/iPad. It never shows inside the installed app, and goes
// away once it's been dismissed or the app has been installed.
export default function InstallPrompt() {
  const androidReady = useSyncExternalStore(subscribeInstallPrompt, canPromptInstall);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [showHelp, setShowHelp] = useState(false);

  const ios = isIos();
  if (dismissed || isInstalled() || (!androidReady && !ios)) return null;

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
        <div className="install-help" role="dialog" aria-label="Install on iPhone or iPad">
          <p>
            <strong>Add Hocus Pokers to your Home Screen</strong>
          </p>
          <ol>
            <li>
              Tap the <strong>Share</strong> button <span aria-hidden="true">⬆️</span> in Safari
              (bottom or top of the screen).
            </li>
            <li>
              Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
            </li>
          </ol>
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
