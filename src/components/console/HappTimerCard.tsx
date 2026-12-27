import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Gauge,
  Info,
  Power,
  RefreshCw,
} from 'lucide-react';
import type { AccessKeyRecord, PortalSettings, ServerNode } from '../../types/portal';
import { copyTextSafe } from '../../utils/androidCompat';

interface HappTimerCardProps {
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  selectedServer?: ServerNode;
  linkedUrl: string;
  clientImportUrl: string;
  clientApp: string;
  onToggleConnect: (nextConnected: boolean) => void;
}

function formatDotTimestamp(ms: number): string {
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${mi}`;
}

function formatElapsedHms(startMs: number, nowMs: number): string {
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatCountdown(expiresAtMs: number | null, nowMs: number): {
  text: string;
  expired: boolean;
  progressPercent: number;
} {
  if (expiresAtMs === null) {
    return { text: 'LIFETIME · ∞', expired: false, progressPercent: 100 };
  }
  const diffSec = Math.floor((expiresAtMs - nowMs) / 1000);
  if (diffSec <= 0) {
    return { text: '00:00:00 (EXPIRED)', expired: true, progressPercent: 0 };
  }
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const hms = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const text = days > 0 ? `${days}d ${hms}` : hms;
  // Visual progress bar ratio relative to a 30-day cycle
  const pct = Math.max(4, Math.min(100, Math.round((diffSec / (30 * 86400)) * 100)));
  return { text, expired: false, progressPercent: pct };
}

function extractProfileTitle(linkedUrl: string, fallbackTitle: string): string {
  const raw = linkedUrl.trim();
  if (!raw) return fallbackTitle;
  try {
    const cleaned = raw.replace(/^happ:\/\/add\//i, '');
    const parsed = new URL(cleaned);
    const hash = decodeURIComponent(parsed.hash.replace(/^#/, '')).trim();
    if (hash) return hash.slice(0, 32);
    if (parsed.pathname.includes('/api/sub') || parsed.searchParams.has('sub')) {
      return fallbackTitle;
    }
    return parsed.hostname.replace(/^www\./i, '').toUpperCase().slice(0, 32) || fallbackTitle;
  } catch {
    return fallbackTitle;
  }
}

export function HappTimerCard({
  settings,
  userKey,
  selectedServer,
  linkedUrl,
  clientImportUrl,
  clientApp,
  onToggleConnect,
}: HappTimerCardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [syncing, setSyncing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Live 1-second timer tick (drives running timer, expiry countdown & auto-update countdown)
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const brandTitle = `${settings.brandPrimary} ${settings.brandAccent}`.trim();
  const profileTitle = useMemo(
    () => extractProfileTitle(linkedUrl, brandTitle),
    [linkedUrl, brandTitle]
  );

  const countdown = useMemo(
    () => formatCountdown(userKey.expiresAt, nowMs),
    [userKey.expiresAt, nowMs]
  );

  const isKeyUsable = userKey.state === 'active' && !countdown.expired;
  const isRunning = isKeyUsable && Boolean(userKey.connectedAt);

  // 1-hour auto-update cycle countdown (matches "Autoupdate · 1 h.")
  const autoUpdateCycleSec = 3600;
  const sinceSyncSec = Math.max(0, Math.floor((nowMs - lastSyncedAt) / 1000));
  const nextAutoUpdateSec = autoUpdateCycleSec - (sinceSyncSec % autoUpdateCycleSec);
  const nextSyncText = `${String(Math.floor(nextAutoUpdateSec / 60)).padStart(2, '0')}:${String(
    nextAutoUpdateSec % 60
  ).padStart(2, '0')}`;

  const runningTimerText =
    isRunning && userKey.connectedAt
      ? formatElapsedHms(userKey.connectedAt, nowMs)
      : '00:00:00';

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      await fetch(`/api/sub-status?key=${encodeURIComponent(userKey.key)}`, {
        cache: 'no-store',
      }).catch(() => {});
    } finally {
      window.setTimeout(() => {
        setLastSyncedAt(Date.now());
        setSyncing(false);
      }, 320);
    }
  };

  const handleCopySub = async () => {
    if (!linkedUrl) return;
    await copyTextSafe(linkedUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1600);
  };

  const expFormatted = userKey.expiresAt ? formatDotTimestamp(userKey.expiresAt) : 'Lifetime';

  return (
    <section
      data-testid="happ-live-timer-card"
      className="relative overflow-hidden rounded-[26px] border border-red-500/35 bg-gradient-to-b from-[#171226] via-[#120e1e] to-[#0d0a15] p-4 sm:p-5 text-white shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
    >
      {/* Top Power & Live Session Timer Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="happ-power-toggle"
            onClick={() => onToggleConnect(!isRunning)}
            aria-label={isRunning ? 'Disconnect VPN timer' : 'Connect VPN timer'}
            className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-95 cursor-pointer touch-manipulation ${
              isRunning
                ? 'border-emerald-400 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_0_24px_rgba(16,185,129,0.55)]'
                : 'border-indigo-400/40 bg-indigo-950/80 text-indigo-200 hover:border-red-400/70'
            }`}
          >
            <Power className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-indigo-300/80">
              {isRunning ? 'VPN STREAM RUNNING' : 'TAP POWER TO START TIMER'}
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                data-testid="happ-running-timer"
                className={`font-mono text-2xl font-extrabold tracking-tight tabular-nums ${
                  isRunning ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              >
                {runningTimerText}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {isRunning ? 'LIVE' : 'IDLE'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleConnect(!isRunning)}
          className={`shrink-0 rounded-xl px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.06em] transition-all active:scale-95 cursor-pointer touch-manipulation ${
            isRunning
              ? 'border border-red-500/45 bg-red-500/15 text-red-300 hover:bg-red-500/25'
              : 'crimson-cta text-white shadow-md shadow-red-600/30'
          }`}
        >
          {isRunning ? 'Stop' : 'Start Timer'}
        </button>
      </div>

      {/* Happ-style Subscription Card (matches user's Happ screenshot layout) */}
      <div className="mt-3.5 rounded-2xl border border-indigo-400/20 bg-[#1d1833]/90 p-3.5">
        {/* Profile Header Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-base font-extrabold tracking-wide text-white">
              {profileTitle}
            </h3>
            <p className="mt-0.5 text-[11px] font-medium text-indigo-200/75 tabular-nums">
              {formatDotTimestamp(lastSyncedAt)} | Autoupdate · 1 h.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleManualSync}
              aria-label="Sync subscription now"
              title="Refresh subscription"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-indigo-200 hover:bg-white/10 cursor-pointer touch-manipulation"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin text-emerald-400' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={handleCopySub}
              aria-label="Copy subscription link"
              title="Copy Happ Subscription Link"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-indigo-200 hover:bg-white/10 cursor-pointer touch-manipulation"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* 0B/∞ Progress Bar Row */}
        <div className="mt-3 flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-indigo-300/75" aria-hidden="true" />
          <div className="relative h-5 flex-1 overflow-hidden rounded-full border border-indigo-300/25 bg-[#120e22]">
            <div
              className={`h-full transition-all duration-500 ${
                isRunning
                  ? 'bg-gradient-to-r from-red-600/80 via-amber-500/80 to-emerald-500/80'
                  : 'bg-indigo-500/20'
              }`}
              style={{ width: isRunning ? `${countdown.progressPercent}%` : '0%' }}
            />
            <span className="absolute inset-0 flex items-center justify-center font-mono text-[10.5px] font-bold text-white drop-shadow">
              0B/∞
            </span>
          </div>
        </div>

        {/* Status / Announcement Line (just like Happ) */}
        <div className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[11px] font-semibold">
          {isRunning ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Active · Auto-Update in {nextSyncText} · Exp {expFormatted}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span>Subscription is inactive — reconnect or contact support.</span>
            </span>
          )}
        </div>

        {/* Live Timing Grid: Plan Countdown + Next Auto-Update */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-white/10 bg-[#130f24]/90 px-3 py-2">
            <p className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.09em] text-indigo-300/75">
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>Plan Remaining</span>
            </p>
            <p
              data-testid="happ-expiry-countdown"
              className={`mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums ${
                countdown.expired ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              {countdown.text}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#130f24]/90 px-3 py-2">
            <p className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.09em] text-indigo-300/75">
              <Gauge className="h-3 w-3" aria-hidden="true" />
              <span>Auto-Update (1h)</span>
            </p>
            <p
              data-testid="happ-autoupdate-countdown"
              className="mt-0.5 font-mono text-xs sm:text-sm font-extrabold text-emerald-300 tabular-nums"
            >
              Next in {nextSyncText}
            </p>
          </div>
        </div>

        {/* Bottom Active / OFF Node Row (left vertical indicator bar matching Happ screenshot) */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#151128] px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`h-7 w-1 shrink-0 rounded-full ${
                isRunning
                  ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]'
                  : 'bg-white/80'
              }`}
            />
            <div className="min-w-0">
              <p className="truncate font-display text-xs sm:text-sm font-extrabold tracking-wide text-white">
                {isRunning
                  ? `${profileTitle} ON · ${selectedServer?.name ?? 'Sri Lanka'}`
                  : `${profileTitle} OFF`}
              </p>
              <p className="truncate font-mono text-[10px] text-indigo-200/70">
                {isRunning
                  ? `${selectedServer?.protocol ?? 'VLESS'} · ~${selectedServer?.latencyMs ?? 18} ms · Running`
                  : 'Waiting for connection · Tap Start Timer or Open Happ'}
              </p>
            </div>
          </div>

          {clientImportUrl && (
            <a
              href={clientImportUrl}
              onClick={() => {
                if (!isRunning) onToggleConnect(true);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-500/25 border border-indigo-400/35 px-2.5 py-1.5 text-[10.5px] font-bold text-indigo-100 hover:bg-indigo-500/35 touch-manipulation whitespace-nowrap"
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
              <span>{clientApp}</span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
