import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isWebView, install } = usePWAInstall();
  const [showHint, setShowHint] = useState(false);

  // Already running as installed standalone app or inside a native Android WebView shell
  if (isInstalled || isWebView) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        data-testid="pwa-install-btn"
        className="inline-flex items-center gap-1.5 rounded-full border border-red-500/45 bg-red-600/12 px-2.5 py-2 text-[10px] sm:text-[11px] font-bold tracking-[0.06em] uppercase text-red-700 hover:bg-red-600/20 dark:border-red-500/45 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25 transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
        title="Install TAMILAN PRO on your phone"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>
    );
  }

  // Fallback install instructions for iOS Safari or Android browsers that haven't fired beforeinstallprompt yet
  if (isIOS || isAndroid) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowHint(true)}
          data-testid="pwa-install-guide-btn"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-zinc-100/90 px-2.5 py-2 text-[10px] sm:text-[11px] font-bold tracking-[0.06em] uppercase text-zinc-700 hover:border-red-500/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
          title="Add TAMILAN PRO to Home Screen"
        >
          {isIOS ? (
            <Share className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className={compact ? 'hidden sm:inline' : ''}>Add App</span>
        </button>

        {showHint && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install app instructions"
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={() => setShowHint(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-[#2e2226] dark:bg-[#141116]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                  Install TAMILAN PRO
                </h2>
                <button
                  type="button"
                  onClick={() => setShowHint(false)}
                  aria-label="Close"
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                {isIOS
                  ? 'Tap the Share button in Safari, then choose "Add to Home Screen" to launch TAMILAN PRO full-screen like a native app.'
                  : 'Tap the browser menu (⋮) in Chrome or Samsung Internet, then choose "Install app" or "Add to Home screen" for full-screen Android access.'}
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
