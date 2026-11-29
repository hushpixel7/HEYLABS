import React, { useState } from 'react';
import { Download, Monitor, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-800 hover:text-zinc-950 bg-white border border-zinc-200 hover:border-zinc-400 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Download App</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-zinc-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-app-modal-title"
            className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-zinc-900" />
                <h2
                  id="install-app-modal-title"
                  className="font-display text-base font-bold text-zinc-950"
                >
                  Download &amp; Install HEY LABS Desktop App
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install guide"
                className="w-8 h-8 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-zinc-600 leading-relaxed">
              {isIOS ? (
                <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-lg space-y-1.5">
                  <div className="font-semibold text-zinc-950 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Install on iPhone / iPad</span>
                  </div>
                  <p>1. Tap the <strong>Share</strong> icon in Safari’s toolbar.</p>
                  <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                </div>
              ) : (
                <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-lg space-y-1.5">
                  <div className="font-semibold text-zinc-950 flex items-center gap-1.5">
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Install as Standalone Windows / Mac App</span>
                  </div>
                  <p>
                    1. Open the app in its own browser tab (Chrome or Edge) if currently inside an embedded preview frame.
                  </p>
                  <p>
                    2. Click the <strong>Install HEY LABS</strong> icon on the right side of the browser address bar (or open <strong>⋮ → Cast, save, and share → Install HEY LABS</strong>).
                  </p>
                  <p>
                    HEY LABS will appear on your Desktop / Start Menu / Dock and launch in its own app window.
                  </p>
                </div>
              )}

              <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-lg space-y-1.5">
                <div className="font-semibold text-zinc-950">
                  Or Download &amp; Run Locally from GitHub
                </div>
                <p>
                  Download ZIP / clone from GitHub, paste your <code className="font-mono">GEMINI_API_KEY</code> in <code className="font-mono">.env</code>, and double-click <code className="font-mono">start.bat</code> (Windows) or run <code className="font-mono">./start.sh</code> (Mac/Linux).
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-2.5 text-xs font-medium text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
