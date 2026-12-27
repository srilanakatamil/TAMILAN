import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  LogOut,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import type { AccessKeyRecord, PortalSettings, ServerNode } from '../../types/portal';
import {
  formatRemainingDuration,
  maskAccessKey,
  maskDeviceId,
} from '../../utils/keyLogic';
import { copyTextSafe } from '../../utils/androidCompat';

interface UserTabProps {
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  servers: ServerNode[];
  onGoToInstall: () => void;
  onSignOut: () => void;
}

export function UserTab({
  settings,
  userKey,
  servers,
  onGoToInstall,
  onSignOut,
}: UserTabProps) {
  const [revealKey, setRevealKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  const started = Boolean(userKey.connectedAt);
  const onlineCount = servers.filter((s) => s.status === 'online').length;
  const deviceOs = userKey.selectedDeviceOs ?? 'Android';
  const remainingLabel = started ? formatRemainingDuration(userKey.expiresAt) : '—';

  const handleCopyKey = async () => {
    await copyTextSafe(userKey.key);
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 1600);
  };

  return (
    <div className="space-y-4">
      {/* Status Ring Card */}
      <section className="flex flex-col items-center gap-5 rounded-[26px] border border-zinc-200 bg-white p-5 sm:flex-row sm:p-6 dark:border-[#2a2228] dark:bg-[#120f14]">
        {/* Dotted Status Ring */}
        <div className="relative flex h-[136px] w-[136px] shrink-0 items-center justify-center">
          <svg width="136" height="136" viewBox="0 0 136 136" className="-rotate-90">
            <defs>
              <linearGradient id="userDottedRing" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="55%" stopColor="#dc2626" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
            <circle
              cx="68"
              cy="68"
              r="58"
              fill="none"
              stroke="url(#userDottedRing)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={started ? '364' : '1 12'}
              opacity={started ? 1 : 0.72}
            />
          </svg>
          <div className="absolute flex flex-col items-center text-center px-3">
            <span className="font-display text-lg font-extrabold text-zinc-950 dark:text-white tabular-nums leading-tight">
              {started ? remainingLabel.replace(' left', '') : '—'}
            </span>
            <span className="mt-1 text-[9.5px] font-bold tracking-[0.12em] uppercase text-zinc-500 dark:text-zinc-400">
              {started ? 'ACTIVE' : 'NOT STARTED'}
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.1em] uppercase ${
              started
                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                : 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                started ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
            {started ? 'ACTIVE' : 'NOT STARTED'}
          </span>

          <h1 className="mt-2.5 font-display text-xl sm:text-2xl font-extrabold text-zinc-950 dark:text-white leading-tight">
            {settings.brandPrimary} Ultimate
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            All functions unlocked · one personal key
          </p>
        </div>
      </section>

      {/* 3-Column Mini Stats */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-[#2a2228] dark:bg-[#120f14]">
          <p className="text-[9.5px] font-bold tracking-[0.12em] uppercase text-zinc-500 dark:text-zinc-400">
            TIME LEFT
          </p>
          <p className="mt-2 font-display text-sm sm:text-base font-extrabold text-red-600 dark:text-amber-400 tabular-nums truncate">
            {remainingLabel}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-[#2a2228] dark:bg-[#120f14]">
          <p className="text-[9.5px] font-bold tracking-[0.12em] uppercase text-zinc-500 dark:text-zinc-400">
            NODES
          </p>
          <p className="mt-2 font-display text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white tabular-nums">
            {onlineCount}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-[#2a2228] dark:bg-[#120f14]">
          <p className="text-[9.5px] font-bold tracking-[0.12em] uppercase text-zinc-500 dark:text-zinc-400">
            DEVICE
          </p>
          <p className="mt-2 font-display text-sm sm:text-base font-extrabold text-zinc-950 dark:text-white truncate">
            {deviceOs}
          </p>
        </div>
      </div>

      {/* Device linked table */}
      <section className="rounded-[24px] border border-zinc-200 bg-white p-4 sm:p-5 dark:border-[#2a2228] dark:bg-[#120f14]">
        <div className="flex items-center gap-3 border-b border-zinc-200/80 pb-4 dark:border-zinc-800/80">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white leading-tight">
              Device linked
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              This key is bound to this phone
            </p>
          </div>
        </div>

        <dl className="divide-y divide-zinc-200/70 text-xs sm:text-[13px] dark:divide-zinc-800/70">
          <div className="flex items-center justify-between gap-3 py-3.5">
            <dt className="text-[10.5px] font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
              ACCESS KEY
            </dt>
            <dd className="flex items-center gap-1.5 font-mono font-bold text-zinc-950 dark:text-white">
              <span className="truncate">{revealKey ? userKey.key : maskAccessKey(userKey.key)}</span>
              <button
                type="button"
                aria-label={revealKey ? 'Hide access key' : 'Reveal access key'}
                onClick={() => setRevealKey((v) => !v)}
                className="rounded p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                {revealKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                aria-label="Copy access key"
                onClick={handleCopyKey}
                className="rounded p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                {copiedKey ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-3.5">
            <dt className="text-[10.5px] font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
              DEVICE ID
            </dt>
            <dd className="font-mono font-bold text-zinc-950 dark:text-white">
              {maskDeviceId(userKey.boundDeviceId)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-3.5">
            <dt className="text-[10.5px] font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
              PLATFORM
            </dt>
            <dd className="font-bold text-zinc-950 dark:text-white">{deviceOs}</dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-3.5">
            <dt className="text-[10.5px] font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
              VALID UNTIL
            </dt>
            <dd className="font-bold text-zinc-950 dark:text-white text-right">
              {started
                ? userKey.expiresAt
                  ? new Date(userKey.expiresAt).toLocaleDateString()
                  : 'Lifetime'
                : 'Starts on your first connect'}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-3.5">
            <dt className="text-[10.5px] font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
              TIMER START
            </dt>
            <dd className="font-bold text-zinc-950 dark:text-white text-right">
              {started && userKey.connectedAt
                ? new Date(userKey.connectedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Begins on first Happ connect'}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-3.5">
            <dt className="text-[10.5px] font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
              TIME LEFT
            </dt>
            <dd className="font-bold text-zinc-950 dark:text-white text-right">
              {started ? formatRemainingDuration(userKey.expiresAt) : 'Connect via Happ to begin'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Change server / reinstall button */}
      <button
        type="button"
        onClick={onGoToInstall}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white px-5 py-3.5 text-sm font-bold text-zinc-900 transition-colors hover:border-red-400 dark:border-[#2a2228] dark:bg-[#141117] dark:text-white dark:hover:border-red-500/50 cursor-pointer touch-manipulation"
      >
        <RotateCw className="h-4 w-4" aria-hidden="true" />
        <span>Change server / reinstall</span>
      </button>

      {/* Sign Out link */}
      <div className="flex items-center justify-center gap-4 pt-1 text-xs font-semibold">
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 text-zinc-600 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}
