import { useState } from 'react';
import { AlertCircle, ArrowRight, Lock, ShieldCheck, User } from 'lucide-react';
import type { PortalSettings } from '../types/portal';
import { BrandMark } from './BrandMark';

interface AdminLoginViewProps {
  settings: PortalSettings;
  error: string | null;
  onSubmit: (username: string, password: string) => void;
}

export function AdminLoginView({ settings, error, onSubmit }: AdminLoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(username, password);
  };

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-16">
      <section
        aria-labelledby="admin-signin-heading"
        className="relative w-full max-w-[436px] overflow-hidden rounded-[28px] border border-zinc-200/90 bg-white p-6 shadow-[0_24px_70px_rgba(15,17,23,0.08)] dark:border-[#2a1d21] dark:bg-[#121014] dark:shadow-[0_28px_80px_rgba(0,0,0,0.78)] sm:p-9"
      >
        <div
          aria-hidden="true"
          className="console-top-glow pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
        />

        <div className="border-b border-zinc-200/80 pb-6 dark:border-zinc-800/80">
          <BrandMark
            primary={settings.brandPrimary}
            accent="ADMIN"
            subtitle="Admin Control Panel"
          />
        </div>

        <div className="mt-7">
          <h1
            id="admin-signin-heading"
            className="font-display text-[26px] font-bold tracking-tight text-zinc-950 dark:text-white leading-tight [text-wrap:balance]"
          >
            Admin Control Sign In
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            Manage access keys, device locks, server nodes, functions, and export your standalone PHP file.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="admin-username"
              className="block text-[11px] font-semibold tracking-[0.09em] text-zinc-800 uppercase dark:text-zinc-200"
            >
              Username
            </label>
            <div className="relative mt-2">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                id="admin-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin username"
                autoComplete="username"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-3 pl-10 pr-4 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-red-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/20 dark:border-[#2f2328] dark:bg-[#191519] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-red-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-[11px] font-semibold tracking-[0.09em] text-zinc-800 uppercase dark:text-zinc-200"
            >
              Password
            </label>
            <div className="relative mt-2">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                autoComplete="current-password"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-3 pl-10 pr-4 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-red-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/20 dark:border-[#2f2328] dark:bg-[#191519] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-red-500"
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
            className="crimson-cta mt-2 flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 transition-transform duration-150 active:scale-[0.99] cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <span>Open Admin Control</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </section>

      <div className="mt-6 flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
        <ShieldCheck className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
        <span>Dedicated Admin Website · Separate from Customer Portal</span>
      </div>
    </main>
  );
}
