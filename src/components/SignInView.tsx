import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Lock,
} from 'lucide-react';
import type { PortalSettings } from '../types/portal';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface SignInViewProps {
  settings: PortalSettings;
  error: string | null;
  onSubmitKey: (key: string) => void;
}

export function SignInView({
  settings,
  error,
  onSubmitKey,
}: SignInViewProps) {
  const [accessKey, setAccessKey] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitKey(accessKey);
  };

  return (
    <main className="safe-pt safe-pb flex min-h-screen min-h-[100dvh] flex-col items-center justify-center px-4 pt-20 pb-16 sm:py-20">
      <section
        aria-labelledby="console-signin-heading"
        className="relative w-full max-w-[440px] overflow-hidden rounded-[28px] border border-zinc-200/90 bg-white p-6 shadow-[0_24px_70px_rgba(15,17,23,0.08)] dark:border-[#2a1d21] dark:bg-[#121014] dark:shadow-[0_28px_80px_rgba(0,0,0,0.78)] sm:p-9"
      >
        <div
          aria-hidden="true"
          className="console-top-glow pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
        />

        <div className="border-b border-zinc-200/80 pb-6 dark:border-zinc-800/80">
          <BrandMark
            primary={settings.brandPrimary}
            accent={settings.brandAccent}
            subtitle={settings.editionLabel}
          />
        </div>

        <div className="mt-7">
          <h1
            id="console-signin-heading"
            className="font-display text-[26px] sm:text-[28px] font-bold tracking-tight text-zinc-950 dark:text-white leading-tight [text-wrap:balance]"
          >
            Sign in to your Console
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">
            Enter your access key to open live functions, skins, and server setup on any phone or device.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
          <div>
            <label
              htmlFor="access-key-input"
              className="block text-[11px] font-semibold tracking-[0.09em] text-zinc-800 uppercase dark:text-zinc-200"
            >
              Access Key
            </label>
            <div className="relative mt-2">
              <KeyRound
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-red-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <input
                id="access-key-input"
                type="text"
                value={accessKey}
                onChange={(e) => setAccessKey(e.target.value)}
                placeholder="Enter your access key"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-3.5 pl-10 pr-4 font-mono text-sm text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 transition-colors focus:border-red-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/20 dark:border-[#2f2328] dark:bg-[#191519] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-red-500 dark:focus:bg-[#1c161b]"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700 dark:border-red-500/35 dark:bg-red-500/12 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="crimson-cta flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 transition-transform duration-150 active:scale-[0.99] cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#121014]"
          >
            <span>Continue</span>
            <span
              className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/20"
              aria-hidden="true"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>
        </form>

        <div className="mt-6 flex items-center gap-2.5 border-t border-zinc-200/80 pt-5 text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
          <Lock className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
          <span>
            {settings.enforceDeviceLock
              ? 'Works on Android, iOS, tablet & desktop. First sign-in links this device.'
              : 'Works on all phones & devices with device lock relaxed.'}
          </span>
        </div>
      </section>

      <footer className="mt-6 flex flex-col items-center gap-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <span>{settings.footerLabel}</span>
          <PWAInstallButton />
        </div>
      </footer>
    </main>
  );
}
