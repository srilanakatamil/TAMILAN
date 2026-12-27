import {
  Crosshair,
  Eye,
  Flame,
  HeartPulse,
  MapPin,
  Radar,
  RefreshCw,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Target,
  UserCheck,
  Zap,
} from 'lucide-react';
import type { OptionSafetyTag } from '../../types/portal';

export function getFunctionIcon(key: string) {
  switch (key) {
    case 'aimbot':
    case 'sniper_assist':
    case 'sniper_noscope':
    case 'aimlag_fire':
    case 'aimkill_craftland':
    case 'craftland_close_call':
      return Crosshair;
    case 'body_headshot':
      return Target;
    case 'mark_location':
      return MapPin;
    case 'esp_box_line':
    case 'esp_skeleton':
      return Eye;
    case 'esp_distance_hp':
      return Radar;
    case 'enemy_freeze':
      return Snowflake;
    case 'speed_boost':
      return Zap;
    case 'fast_reload':
      return RefreshCw;
    case 'no_recoil_control':
      return Flame;
    case 'quick_weapon_switch':
      return Sparkles;
    case 'auto_medkit_timing':
      return HeartPulse;
    default:
      return UserCheck;
  }
}

export function RiskBadge({ tag }: { tag?: OptionSafetyTag }) {
  if (!tag || tag === 'NONE') return null;
  if (tag === 'SAFE') {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[9.5px] font-bold tracking-[0.06em] text-emerald-700 uppercase dark:text-emerald-400">
        SAFE
      </span>
    );
  }
  if (tag === 'UNDER TESTING') {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[9.5px] font-bold tracking-[0.06em] text-amber-700 uppercase dark:text-amber-400">
        UNDER TESTING
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-red-500/40 bg-red-500/12 px-2 py-0.5 text-[9.5px] font-bold tracking-[0.06em] text-red-700 uppercase dark:text-red-400">
      <ShieldAlert className="mr-0.5 h-2.5 w-2.5" aria-hidden="true" />
      RISK
    </span>
  );
}

interface SwitchToggleProps {
  checked: boolean;
  disabled?: boolean;
  label: string;
  size?: 'md' | 'sm';
  onChange: (next: boolean) => void;
}

export function SwitchToggle({
  checked,
  disabled = false,
  label,
  size = 'md',
  onChange,
}: SwitchToggleProps) {
  const track = size === 'sm' ? 'h-8 w-14' : 'h-9 w-16';
  const knob = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';
  const translate = checked
    ? size === 'sm'
      ? 'translate-x-7'
      : 'translate-x-8'
    : 'translate-x-1';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-state={checked ? 'on' : 'off'}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`tamilan-switch-btn ${track} relative inline-flex shrink-0 items-center rounded-full border transition-all duration-200 active:scale-95 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
        checked
          ? 'border-red-400/70 bg-gradient-to-r from-amber-500 via-red-500 to-rose-600 shadow-[0_0_16px_rgba(239,68,68,0.4)]'
          : 'border-zinc-300 bg-zinc-200 dark:border-zinc-700 dark:bg-[#1a1a24]'
      } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
    >
      <span
        className={`${knob} ${translate} inline-block rounded-full bg-white shadow-sm transition-transform duration-200`}
      />
    </button>
  );
}

interface CircularRingProps {
  percent: number;
  label: string;
  active?: boolean;
  size?: number;
  strokeWidth?: number;
  gradientId: string;
}

export function CircularRing({
  percent,
  label,
  active = true,
  size = 86,
  strokeWidth = 7,
  gradientId,
}: CircularRingProps) {
  const clamped = Math.min(100, Math.max(0, percent));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c - (clamped / 100) * c;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="55%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-zinc-200 dark:text-[#2a2224]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={active ? `url(#${gradientId})` : '#6b5b5c'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={dashOffset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute font-display text-sm sm:text-base font-extrabold tabular-nums text-zinc-900 dark:text-white">
        {label}
      </span>
    </div>
  );
}
