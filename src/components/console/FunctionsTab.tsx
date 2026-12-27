import { useMemo, useState } from 'react';
import {
  Crosshair,
  Eye,
  Layers,
  Lock,
  Search,
  Snowflake,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AccessKeyRecord,
  AimbotPresetKey,
  ConsoleOption,
  OptionCategory,
  PortalResource,
  PortalSettings,
} from '../../types/portal';
import {
  AIMBOT_PRESETS,
  getAimbotLabel,
  getAimbotPercent,
  getAimbotReticleTop,
  getAimbotState,
  getHeadshotLabel,
  getHeadshotRate,
  resolveOptionEnabled,
} from '../../utils/keyLogic';
import { CircularRing, getFunctionIcon, RiskBadge, SwitchToggle } from './consoleUi';
import { SwitchCodeCard } from './SwitchCodeCard';
import { ResourcesPanel } from './ResourcesPanel';
import { isSoundEnabled, playSwitchSound, setSoundEnabled } from '../../utils/soundFx';

const TARGET_AVATAR_SRC = '/src/assets/images/tamilan_target_avatar_1798311044756.jpg';

interface FunctionsTabProps {
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  options: ConsoleOption[];
  resources: PortalResource[];
  onToggleOption: (optionId: string, nextEnabled: boolean) => void;
  canSwitchBack?: boolean;
  onSwitchBack?: () => void;
  onUpdateAimbot: (patch: {
    mode?: 'presets' | 'custom';
    presetKey?: AimbotPresetKey;
    customPercent?: number;
  }) => void;
  onUpdateHeadshotRate: (rate: number) => void;
}

const HEADSHOT_QUICK = [25, 50, 75, 90, 100];

export function FunctionsTab({
  settings,
  userKey,
  options,
  resources,
  onToggleOption,
  canSwitchBack = false,
  onSwitchBack,
  onUpdateAimbot,
  onUpdateHeadshotRate,
}: FunctionsTabProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | OptionCategory>('All');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [pointerHighlight, setPointerHighlight] = useState(false);

  const focusPointerSource = () => {
    setPointerHighlight(true);
    const el = document.getElementById('aimbot-pointer-source-anchor');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => setPointerHighlight(false), 1800);
  };

  const handleToggleWithSound = (optionId: string, next: boolean) => {
    playSwitchSound(next ? 'on' : 'off');
    onToggleOption(optionId, next);
  };

  const handleSoundToggle = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playSwitchSound('on');
  };

  const handleSwitchBackClick = () => {
    if (!canSwitchBack || !onSwitchBack) return;
    playSwitchSound('back');
    onSwitchBack();
  };

  const activeCount = useMemo(
    () => options.filter((o) => resolveOptionEnabled(o, userKey)).length,
    [options, userKey]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: options.length,
      Aim: 0,
      Visuals: 0,
      Freeze: 0,
      'Combat & Move': 0,
    };
    for (const o of options) {
      counts[o.category] = (counts[o.category] ?? 0) + 1;
    }
    return counts;
  }, [options]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return options.filter((o) => {
      if (category !== 'All' && o.category !== category) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.category.toLowerCase().includes(q)
      );
    });
  }, [options, search, category]);

  const aimbotOption = filtered.find((o) => o.featuredType === 'aimbot');
  const headshotOption = filtered.find((o) => o.featuredType === 'headshot');
  const compactOptions = filtered.filter(
    (o) => o.featuredType !== 'aimbot' && o.featuredType !== 'headshot'
  );

  const aimbotState = getAimbotState(userKey);
  const aimbotPercent = getAimbotPercent(userKey);
  const aimbotLabel = getAimbotLabel(userKey);
  const reticleTop = getAimbotReticleTop(userKey);
  const headshotRate = getHeadshotRate(userKey);
  const headshotLabel = getHeadshotLabel(headshotRate);

  const pills: { id: 'All' | OptionCategory; label: string; icon: typeof Layers }[] = [
    { id: 'All', label: 'All', icon: Layers },
    { id: 'Aim', label: 'Aim', icon: Crosshair },
    { id: 'Visuals', label: 'Visuals', icon: Eye },
    { id: 'Freeze', label: 'Freeze', icon: Snowflake },
    { id: 'Combat & Move', label: 'Combat & Move', icon: Sparkles },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-[28px] sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-none">
          Live <span className="crimson-text-gradient">functions</span>
        </h1>
        <div className="flex items-center gap-2">
          {onSwitchBack && (
            <button
              type="button"
              data-testid="switch-back-btn"
              onClick={handleSwitchBackClick}
              disabled={!canSwitchBack}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[10.5px] font-bold transition-colors touch-manipulation ${
                canSwitchBack
                  ? 'border-amber-500/50 bg-amber-500/12 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300 cursor-pointer'
                  : 'border-zinc-200 bg-zinc-100/70 text-zinc-400 dark:border-[#2a2228] dark:bg-[#141117] dark:text-zinc-600 cursor-not-allowed'
              }`}
              aria-label="Switch back to previous state"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Switch Back</span>
            </button>
          )}
          <button
            type="button"
            data-testid="sound-toggle-btn"
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Mute switch sound' : 'Unmute switch sound'}
            onClick={handleSoundToggle}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[10.5px] font-bold transition-colors cursor-pointer touch-manipulation ${
              soundOn
                ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'border-zinc-200 bg-white text-zinc-500 dark:border-[#2a2228] dark:bg-[#141117] dark:text-zinc-400'
            }`}
          >
            {soundOn ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden min-[400px]:inline">{soundOn ? 'SFX ON' : 'SFX OFF'}</span>
          </button>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] uppercase text-red-600 dark:text-amber-400 tabular-nums">
            <span className="h-2 w-2 rounded-full bg-red-500 dark:bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
            {activeCount} ACTIVE
          </span>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search functions"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search functions..."
          className="w-full rounded-2xl border border-zinc-200 bg-white py-3 pl-11 pr-4 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20 dark:border-[#2a2228] dark:bg-[#110f14] dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />
      </div>

      {/* Horizontal Category Pills */}
      <div
        role="tablist"
        aria-label="Function categories"
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
      >
        {pills.map((pill) => {
          const Icon = pill.icon;
          const active = category === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(pill.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer touch-manipulation whitespace-nowrap ${
                active
                  ? 'crimson-cta border-red-400/50 text-white shadow-[0_6px_18px_rgba(220,38,38,0.3)]'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-red-300 dark:border-[#2a2228] dark:bg-[#110f14] dark:text-zinc-300 dark:hover:border-red-500/40'
              }`}
            >
              {pill.id !== 'All' && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{pill.label}</span>
              <span
                className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  active
                    ? 'bg-white/25 text-white'
                    : 'bg-zinc-100 text-zinc-600 dark:bg-[#1e1920] dark:text-zinc-400'
                }`}
              >
                {categoryCounts[pill.id] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty Search State */}
      {filtered.length === 0 && (
        <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center dark:border-[#2a2228] dark:bg-[#110f14]">
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            No functions match &ldquo;{search}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('All');
            }}
            className="mt-3 rounded-xl border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* FEATURED AIMBOT CARD */}
      {aimbotOption && (() => {
        const isOn = resolveOptionEnabled(aimbotOption, userKey);
        return (
          <section
            aria-label="Aimbot configuration"
            className={`relative overflow-hidden rounded-[26px] border p-4 sm:p-5 transition-colors ${
              isOn
                ? 'border-red-500/45 bg-gradient-to-b from-red-50/80 via-white to-white shadow-[0_14px_38px_rgba(220,38,38,0.12)] dark:from-[#261414] dark:via-[#141013] dark:to-[#100d10] dark:shadow-[0_18px_46px_rgba(220,38,38,0.18)]'
                : 'border-zinc-200 bg-white dark:border-[#2a2228] dark:bg-[#110f14]'
            }`}
          >
            {/* Top row */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors ${
                    isOn
                      ? 'crimson-cta text-white shadow-[0_8px_20px_rgba(220,38,38,0.35)]'
                      : 'border border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-[#1c181e] dark:text-zinc-400'
                  }`}
                >
                  <Crosshair className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white leading-tight">
                      {aimbotOption.name}
                    </h2>
                    {aimbotOption.scriptFileName?.trim() && (
                      <span
                        data-testid={`switch-filename-${aimbotOption.key}`}
                        className="inline-flex max-w-full items-center rounded-md border border-amber-500/45 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300 truncate"
                      >
                        {aimbotOption.scriptFileName.trim()}
                      </span>
                    )}
                    {resources
                      .filter((r) => r.enabled && r.targetOptionId === aimbotOption.id)
                      .slice(0, 2)
                      .map((r) => (
                        <span
                          key={r.id}
                          className="inline-flex max-w-full items-center rounded-md border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300 truncate"
                        >
                          {r.name}
                        </span>
                      ))}
                  </div>
                  <p
                    className={`mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.1em] uppercase ${
                      isOn
                        ? 'text-red-600 dark:text-amber-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isOn ? 'bg-red-500 dark:bg-amber-400' : 'bg-zinc-400'
                      }`}
                    />
                    {isOn ? 'ACTIVE' : 'OFFLINE'}
                  </p>
                </div>
              </div>
              <SwitchToggle
                checked={isOn}
                disabled={aimbotOption.adminLocked}
                label={`Toggle ${aimbotOption.name}`}
                onChange={(next) => handleToggleWithSound(aimbotOption.id, next)}
              />
            </div>

            <p className="mt-3 text-xs sm:text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              {aimbotOption.description}
            </p>

            {/* PRESETS / CUSTOM Segmented Switch */}
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-zinc-200 bg-zinc-100 p-1 dark:border-[#2a2228] dark:bg-[#0b090c]">
              <button
                type="button"
                onClick={() => onUpdateAimbot({ mode: 'presets' })}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] sm:text-xs font-bold tracking-[0.06em] uppercase transition-all cursor-pointer touch-manipulation ${
                  aimbotState.mode === 'presets'
                    ? 'crimson-cta text-white shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>PRESETS</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateAimbot({ mode: 'custom' })}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] sm:text-xs font-bold tracking-[0.06em] uppercase transition-all cursor-pointer touch-manipulation ${
                  aimbotState.mode === 'custom'
                    ? 'crimson-cta text-white shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <span>CUSTOM (40-90%)</span>
              </button>
            </div>

            {/* Ring + Label + Target Portrait Box */}
            <div className="mt-4 flex items-center justify-between gap-2 sm:gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 sm:p-4 dark:border-[#2a2024] dark:bg-[#0c0a0d]">
              <CircularRing
                percent={aimbotPercent}
                label={`${aimbotPercent}%`}
                active={isOn}
                size={68}
                strokeWidth={6}
                gradientId="aimbotRingGrad"
              />

              <div className="min-w-0 flex-1 text-center px-1">
                <p
                  data-testid="aimbot-current-label"
                  className="font-display text-lg sm:text-2xl font-extrabold italic tracking-tight text-zinc-950 dark:text-white leading-tight truncate"
                >
                  {aimbotLabel}
                </p>
                {aimbotState.mode === 'presets' && aimbotState.presetKey === 'neck' && (
                  <span className="mt-1.5 inline-flex max-w-full items-center justify-center rounded-full border border-red-400/50 bg-red-500/10 px-2 py-0.5 text-[8.5px] sm:px-2.5 sm:text-[9.5px] font-bold tracking-[0.08em] uppercase text-red-700 whitespace-nowrap dark:text-amber-300">
                    RECOMMENDED
                  </span>
                )}
                <p className="mt-1.5 text-[10.5px] sm:text-[11px] text-zinc-500 dark:text-zinc-400">
                  Height of aim
                </p>
              </div>

              {/* Target Character Reticle Frame */}
              <div className="relative h-[112px] w-[84px] sm:h-[138px] sm:w-[106px] shrink-0 overflow-hidden rounded-2xl border border-red-500/45 bg-[#161012] shadow-inner">
                {!avatarFailed ? (
                  <img
                    src={TARGET_AVATAR_SRC}
                    alt="Target hitbox height preview"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-red-950 to-zinc-950 text-xs font-bold text-red-200">
                    TARGET
                  </div>
                )}

                {/* Corner targeting brackets */}
                <span className="pointer-events-none absolute left-1.5 top-1.5 h-3 w-3 rounded-tl border-l-2 border-t-2 border-amber-400" />
                <span className="pointer-events-none absolute right-1.5 top-1.5 h-3 w-3 rounded-tr border-r-2 border-t-2 border-amber-400" />
                <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 rounded-bl border-b-2 border-l-2 border-amber-400" />
                <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 rounded-br border-b-2 border-r-2 border-amber-400" />

                {/* Moving Horizontal Scanline + Clickable Target Reticle Pointer */}
                <div
                  style={{ top: `${reticleTop}%` }}
                  className="absolute inset-x-0 -translate-y-1/2 transition-all duration-300"
                >
                  <div className="pointer-events-none h-[1.5px] w-full bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-90" />
                  <button
                    type="button"
                    data-testid="aimbot-target-pointer-btn"
                    onClick={focusPointerSource}
                    aria-label={`Jump to ${aimbotLabel} pointer source code`}
                    title={`View ${aimbotLabel} pointer source code`}
                    className="absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-red-500/45 shadow-[0_0_16px_rgba(239,68,68,0.95)] cursor-pointer transition-transform hover:scale-110 active:scale-95"
                  >
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-300 ring-2 ring-white/80" />
                  </button>
                </div>

                <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-amber-500 to-red-600 px-2.5 py-0.5 text-[9px] font-extrabold tracking-[0.12em] uppercase text-white shadow">
                  TARGET
                </span>
              </div>
            </div>

            {/* Presets List OR Custom Slider */}
            {aimbotState.mode === 'presets' ? (
              <div className="mt-4 space-y-2 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-2.5 dark:border-[#2a2024] dark:bg-[#0c0a0d]">
                {AIMBOT_PRESETS.map((preset) => {
                  const selected = aimbotState.presetKey === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => onUpdateAimbot({ mode: 'presets', presetKey: preset.key })}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer touch-manipulation ${
                        selected
                          ? 'border-red-500/60 bg-gradient-to-r from-red-500/15 to-amber-500/10 shadow-[0_0_14px_rgba(239,68,68,0.12)] dark:from-[#2c1514] dark:to-[#1d1411]'
                          : 'border-transparent hover:bg-zinc-200/50 dark:hover:bg-[#19151a]'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          selected
                            ? 'border-amber-400 bg-amber-400/15'
                            : 'border-zinc-400 dark:border-zinc-600'
                        }`}
                      >
                        {selected && <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />}
                      </span>

                      <span
                        className={`flex min-w-0 w-28 sm:w-36 shrink-0 flex-col leading-tight ${
                          selected ? 'text-zinc-950 dark:text-white' : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        <span className="text-xs sm:text-[13px] font-semibold truncate">
                          {preset.label}
                        </span>
                        {aimbotOption.pointerCodes?.[preset.key]?.code && (
                          <span className="mt-0.5 inline-flex w-fit max-w-full items-center gap-1 rounded bg-emerald-500/15 px-1 py-0.5 font-mono text-[8.5px] font-bold text-emerald-700 dark:text-emerald-300 truncate">
                            {aimbotOption.pointerCodes[preset.key]?.fileName || 'SRC'}
                          </span>
                        )}
                      </span>

                      <div className="relative h-1.5 flex-1 rounded-full bg-zinc-300/70 dark:bg-[#2a252d]">
                        <div
                          style={{ width: `${preset.percent}%` }}
                          className={`absolute inset-y-0 left-0 rounded-full transition-all duration-200 ${
                            selected
                              ? 'bg-gradient-to-r from-amber-400 via-red-500 to-rose-500'
                              : 'bg-zinc-400 dark:bg-zinc-600'
                          }`}
                        />
                        <span
                          style={{ left: `${preset.percent}%` }}
                          className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white transition-all duration-200 dark:bg-[#110f14] ${
                            selected ? 'border-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]' : 'border-zinc-400 dark:border-zinc-500'
                          }`}
                        />
                      </div>

                      <span
                        className={`w-10 shrink-0 text-right font-mono text-xs font-bold tabular-nums ${
                          selected ? 'text-red-600 dark:text-amber-400' : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {preset.percent}%
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-[#2a2024] dark:bg-[#0c0a0d]">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="aimbot-custom-range"
                    className="text-[11px] font-bold tracking-[0.12em] uppercase text-zinc-500 dark:text-zinc-400"
                  >
                    Custom Hitbox Height
                  </label>
                  <span className="font-display text-lg font-extrabold italic tabular-nums text-red-600 dark:text-amber-400">
                    {aimbotState.customPercent}%
                  </span>
                </div>
                <input
                  id="aimbot-custom-range"
                  type="range"
                  min={40}
                  max={90}
                  step={1}
                  value={aimbotState.customPercent}
                  onChange={(e) =>
                    onUpdateAimbot({ mode: 'custom', customPercent: Number(e.target.value) })
                  }
                  className="crimson-range mt-3"
                />
                <div className="mt-2 flex justify-between font-mono text-[10px] text-zinc-500">
                  <span>40%</span>
                  <span>55%</span>
                  <span>70%</span>
                  <span>80%</span>
                  <span>90%</span>
                </div>
              </div>
            )}

            <div
              id="aimbot-pointer-source-anchor"
              className={pointerHighlight ? 'rounded-2xl ring-2 ring-amber-400 transition-shadow' : ''}
            >
              {isOn &&
                aimbotState.mode === 'presets' &&
                aimbotOption.pointerCodes?.[aimbotState.presetKey]?.code && (
                  <div data-testid="aimbot-pointer-source-card" className="mt-3">
                    <p className="mb-1 inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-amber-700 dark:text-amber-300">
                      <Crosshair className="h-3 w-3" aria-hidden="true" />
                      <span>
                        Pointer Source → {aimbotLabel} ({aimbotPercent}%)
                      </span>
                    </p>
                    <SwitchCodeCard
                      option={{
                        ...aimbotOption,
                        scriptFileName:
                          aimbotOption.pointerCodes[aimbotState.presetKey]?.fileName ||
                          `${aimbotState.presetKey}.java`,
                        scriptCode: aimbotOption.pointerCodes[aimbotState.presetKey]?.code,
                      }}
                      settings={settings}
                      userKey={userKey}
                    />
                  </div>
                )}

              {isOn && aimbotOption.scriptCode?.trim() && (
                <SwitchCodeCard
                  option={aimbotOption}
                  settings={settings}
                  userKey={userKey}
                />
              )}
            </div>
            {isOn && (
              <ResourcesPanel
                resources={resources}
                settings={settings}
                userKey={userKey}
                target="functions"
                optionId={aimbotOption.id}
                compact
              />
            )}
          </section>
        );
      })()}

      {/* FEATURED BODY HEADSHOT CARD */}
      {headshotOption && (() => {
        const isOn = resolveOptionEnabled(headshotOption, userKey);
        return (
          <section
            aria-label="Body Headshot configuration"
            className={`rounded-[26px] border p-4 sm:p-5 transition-colors ${
              isOn
                ? 'border-red-500/45 bg-gradient-to-b from-red-50/75 via-white to-white dark:from-[#241315] dark:via-[#120f13] dark:to-[#100d10]'
                : 'border-zinc-200 bg-white dark:border-[#2a2228] dark:bg-[#110f14]'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                    isOn
                      ? 'crimson-cta text-white shadow-[0_6px_18px_rgba(220,38,38,0.3)]'
                      : 'border border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-[#1c181e] dark:text-zinc-300'
                  }`}
                >
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white leading-tight">
                      {headshotOption.name}
                    </h2>
                    <RiskBadge tag={headshotOption.riskTag} />
                    {headshotOption.scriptFileName?.trim() && (
                      <span className="inline-flex max-w-full items-center rounded-md border border-amber-500/45 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300 truncate">
                        {headshotOption.scriptFileName.trim()}
                      </span>
                    )}
                    {resources
                      .filter((r) => r.enabled && r.targetOptionId === headshotOption.id)
                      .slice(0, 2)
                      .map((r) => (
                        <span
                          key={r.id}
                          className="inline-flex max-w-full items-center rounded-md border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300 truncate"
                        >
                          {r.name}
                        </span>
                      ))}
                  </div>
                  <p
                    className={`mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.1em] uppercase ${
                      isOn
                        ? 'text-red-600 dark:text-amber-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isOn ? 'bg-red-500 dark:bg-amber-400' : 'bg-zinc-400'
                      }`}
                    />
                    {isOn ? 'ACTIVE' : 'OFFLINE'}
                  </p>
                </div>
              </div>
              <SwitchToggle
                checked={isOn}
                disabled={headshotOption.adminLocked}
                label={`Toggle ${headshotOption.name}`}
                onChange={(next) => handleToggleWithSound(headshotOption.id, next)}
              />
            </div>

            <div className="mt-4 flex items-center gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-[#2a2024] dark:bg-[#0c0a0d]">
              <CircularRing
                percent={headshotRate}
                label={`${headshotRate}%`}
                active={isOn}
                size={68}
                strokeWidth={6}
                gradientId="headshotRingGrad"
              />
              <div className="min-w-0">
                <p
                  data-testid="headshot-rate-label"
                  className="font-display text-xl font-extrabold italic text-zinc-950 dark:text-white leading-tight"
                >
                  {headshotLabel}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Drag slider or pick a quick preset below
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-[#2a2024] dark:bg-[#0c0a0d]">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="headshot-rate-slider"
                  className="text-[11px] font-bold tracking-[0.12em] uppercase text-zinc-500 dark:text-zinc-400"
                >
                  HEADSHOT RATE %
                </label>
                <span className="font-display text-xl font-extrabold italic tabular-nums text-red-600 dark:text-amber-400">
                  {headshotRate}%
                </span>
              </div>

              <input
                id="headshot-rate-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={headshotRate}
                onChange={(e) => onUpdateHeadshotRate(Number(e.target.value))}
                className="crimson-range mt-3"
              />

              <div className="mt-2 flex justify-between font-mono text-[10px] text-zinc-500 tabular-nums">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>

              <div className="mt-3 grid grid-cols-5 gap-2">
                {HEADSHOT_QUICK.map((val) => {
                  const selected = headshotRate === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateHeadshotRate(val)}
                      className={`rounded-xl border py-2 text-xs font-bold tabular-nums transition-all cursor-pointer touch-manipulation ${
                        selected
                          ? 'crimson-cta border-red-400/60 text-white shadow-sm'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-red-400 dark:border-[#2a2228] dark:bg-[#141117] dark:text-zinc-300'
                      }`}
                    >
                      {val}%
                    </button>
                  );
                })}
              </div>
            </div>

            {isOn && headshotOption.scriptCode?.trim() && (
              <SwitchCodeCard
                option={headshotOption}
                settings={settings}
                userKey={userKey}
              />
            )}
            {isOn && (
              <ResourcesPanel
                resources={resources}
                settings={settings}
                userKey={userKey}
                target="functions"
                optionId={headshotOption.id}
                compact
              />
            )}
          </section>
        );
      })()}

      {/* 2-COLUMN COMPACT FUNCTION CARDS (remaining 15 options) */}
      {compactOptions.length > 0 && (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          {compactOptions.map((opt) => {
            const Icon = getFunctionIcon(opt.key);
            const isOn = resolveOptionEnabled(opt, userKey);
            return (
              <article
                key={opt.id}
                className={`flex flex-col justify-between rounded-[22px] border p-3.5 sm:p-4 transition-all ${
                  isOn
                    ? 'border-red-500/45 bg-gradient-to-b from-red-50/75 to-white shadow-[0_8px_24px_rgba(220,38,38,0.1)] dark:from-[#261414] dark:to-[#110e12]'
                    : 'border-zinc-200 bg-white dark:border-[#262028] dark:bg-[#110f14]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      isOn
                        ? 'crimson-cta text-white shadow-sm'
                        : 'border border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-[#1b171d] dark:text-zinc-300'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <SwitchToggle
                    size="sm"
                    checked={isOn}
                    disabled={opt.adminLocked}
                    label={`Toggle ${opt.name}`}
                    onChange={(next) => handleToggleWithSound(opt.id, next)}
                  />
                </div>

                <div className="mt-3">
                  <h3 className="font-display text-[14px] sm:text-[15px] font-bold text-zinc-950 dark:text-white leading-snug">
                    {opt.name}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <RiskBadge tag={opt.riskTag} />
                    {(opt.scriptFileName?.trim() || opt.scriptCode?.trim()) && (
                      <span className="inline-flex max-w-full items-center rounded-md border border-amber-500/40 bg-amber-500/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-700 dark:text-amber-300 truncate">
                        {opt.scriptFileName?.trim() || 'FILE'}
                      </span>
                    )}
                    {resources
                      .filter((r) => r.enabled && r.targetOptionId === opt.id)
                      .slice(0, 1)
                      .map((r) => (
                        <span
                          key={r.id}
                          className="inline-flex max-w-full items-center rounded-md border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300 truncate"
                        >
                          {r.name}
                        </span>
                      ))}
                    {opt.adminLocked && (
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-amber-600 dark:text-amber-400">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        Locked
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-2 inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.09em] uppercase ${
                      isOn
                        ? 'text-red-600 dark:text-amber-400'
                        : 'text-zinc-500 dark:text-zinc-500'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isOn ? 'bg-red-500 dark:bg-amber-400' : 'bg-zinc-400 dark:bg-zinc-600'
                      }`}
                    />
                    {isOn ? 'ACTIVE' : 'OFFLINE'}
                  </p>
                  {isOn && opt.scriptCode?.trim() && (
                    <SwitchCodeCard
                      option={opt}
                      settings={settings}
                      userKey={userKey}
                      compact
                    />
                  )}
                  {isOn && (
                    <ResourcesPanel
                      resources={resources}
                      settings={settings}
                      userKey={userKey}
                      target="functions"
                      optionId={opt.id}
                      compact
                    />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ResourcesPanel
        resources={resources}
        settings={settings}
        userKey={userKey}
        target="functions"
      />
    </div>
  );
}
