import { useEffect, useState } from 'react';
import {
  BookOpen,
  Clock,
  Layers,
  Power,
  Shirt,
  User,
} from 'lucide-react';
import type {
  AccessKeyRecord,
  AimbotPresetKey,
  ConsoleOption,
  PortalResource,
  PortalSettings,
  ServerNode,
} from '../types/portal';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';
import { PWAInstallButton } from './PWAInstallButton';
import { FunctionsTab } from './console/FunctionsTab';
import { SkinTab } from './console/SkinTab';
import { InstallTab } from './console/InstallTab';
import { GuideTab } from './console/GuideTab';
import { UserTab } from './console/UserTab';

export type ConsoleTab = 'functions' | 'skin' | 'install' | 'guide' | 'user';

function formatLiveSessionClock(connectedAt: number | null | undefined, nowMs: number): string {
  if (!connectedAt) return 'CONNECT TO START';
  const elapsedSec = Math.max(0, Math.floor((nowMs - connectedAt) / 1000));
  const h = String(Math.floor(elapsedSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, '0');
  const s = String(elapsedSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

interface UserConsoleViewProps {
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  servers: ServerNode[];
  options: ConsoleOption[];
  resources: PortalResource[];
  theme: 'light' | 'dark';
  onChangeTheme: (theme: 'light' | 'dark') => void;
  onToggleOption: (optionId: string, nextEnabled: boolean) => void;
  canSwitchBack?: boolean;
  onSwitchBack?: () => void;
  onUpdateAimbot: (patch: {
    mode?: 'presets' | 'custom';
    presetKey?: AimbotPresetKey;
    customPercent?: number;
  }) => void;
  onUpdateHeadshotRate: (rate: number) => void;
  onSelectSkin: (skinId: string) => void;
  onUpdateInstallState: (patch: {
    hasHappInstalled?: boolean;
    selectedServerId?: string;
    selectedDeviceOs?: 'Android' | 'iOS';
    selectedClientApp?: 'WireBox' | 'Happ' | 'v2rayNG' | 'NekoBox';
    connectedAt?: number | null;
    customHappLink?: string;
  }) => void;
  onSignOut: () => void;
}

export function UserConsoleView({
  settings,
  userKey,
  servers,
  options,
  resources,
  theme,
  onChangeTheme,
  onToggleOption,
  canSwitchBack = false,
  onSwitchBack,
  onUpdateAimbot,
  onUpdateHeadshotRate,
  onSelectSkin,
  onUpdateInstallState,
  onSignOut,
}: UserConsoleViewProps) {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('functions');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const connected = Boolean(userKey.connectedAt);

  useEffect(() => {
    if (!connected) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [connected]);

  const liveClock = formatLiveSessionClock(userKey.connectedAt, nowMs);

  const tabProgressWidth =
    activeTab === 'functions'
      ? 'w-[22%]'
      : activeTab === 'skin'
      ? 'w-[38%]'
      : activeTab === 'install'
      ? 'w-[55%]'
      : activeTab === 'guide'
      ? 'w-[76%]'
      : 'w-full';

  const switchTab = (tab: ConsoleTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-[100dvh] bg-[#f4f1f2] text-zinc-900 dark:bg-[#08070a] dark:text-zinc-100">
      {/* Persistent Top Header */}
      <header className="safe-pt sticky top-0 z-40 border-b border-zinc-200/80 bg-white/92 backdrop-blur-md dark:border-[#241c20] dark:bg-[#0b090d]/92">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3.5 pb-3 sm:px-6">
          <button
            type="button"
            onClick={() => switchTab('functions')}
            className="min-w-0 text-left cursor-pointer focus-visible:outline-none"
          >
            <BrandMark
              primary={settings.brandPrimary}
              accent={settings.brandAccent}
              subtitle={settings.editionLabel}
              size="sm"
            />
          </button>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => switchTab('install')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3.5 py-2 text-[10px] sm:text-[11px] font-bold tracking-[0.07em] uppercase transition-colors whitespace-nowrap tabular-nums cursor-pointer touch-manipulation ${
                connected
                  ? 'border-amber-500/45 bg-amber-500/10 text-amber-700 dark:border-amber-500/40 dark:bg-[#19140e] dark:text-amber-400 font-mono'
                  : 'border-red-500/35 bg-red-500/8 text-red-700 hover:border-red-500 dark:border-amber-500/35 dark:bg-[#1a1413] dark:text-amber-400'
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden min-[440px]:inline">
                {connected ? liveClock : 'CONNECT TO START'}
              </span>
              <span className="min-[440px]:hidden">
                {connected ? liveClock : 'CONNECT'}
              </span>
            </button>

            <PWAInstallButton compact />
            <ThemeToggle theme={theme} onChange={onChangeTheme} compact />
          </div>
        </div>

        {/* Bottom accent edge */}
        <div className="h-[2.5px] w-full bg-zinc-200/70 dark:bg-[#1c1518]">
          <div
            className={`console-progress-edge h-full transition-all duration-300 ${tabProgressWidth}`}
          />
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-3xl px-3.5 pb-32 pt-4 sm:px-6 sm:pt-6">
        {(settings.updateTitle || settings.updateNote) && (
          <div
            role="status"
            data-testid="live-update-banner"
            className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs dark:bg-[#0f1f18]"
          >
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                <span>v{settings.updateVersion || '2.0'} · {settings.updateTitle || 'Live Update'}</span>
              </p>
              {settings.updateNote && (
                <p className="mt-0.5 text-[11.5px] leading-snug text-zinc-700 dark:text-zinc-300">
                  {settings.updateNote}
                </p>
              )}
            </div>
            <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[9.5px] font-extrabold tracking-[0.08em] uppercase text-emerald-700 dark:text-emerald-300">
              AUTO-SYNC
            </span>
          </div>
        )}

        {activeTab === 'functions' && (
          <FunctionsTab
            settings={settings}
            userKey={userKey}
            options={options}
            resources={resources}
            onToggleOption={onToggleOption}
            canSwitchBack={canSwitchBack}
            onSwitchBack={onSwitchBack}
            onUpdateAimbot={onUpdateAimbot}
            onUpdateHeadshotRate={onUpdateHeadshotRate}
          />
        )}

        {activeTab === 'skin' && (
          <SkinTab
            settings={settings}
            userKey={userKey}
            resources={resources}
            onSelectSkin={onSelectSkin}
          />
        )}

        {activeTab === 'install' && (
          <InstallTab
            settings={settings}
            userKey={userKey}
            servers={servers}
            options={options}
            resources={resources}
            onUpdateInstallState={onUpdateInstallState}
          />
        )}

        {activeTab === 'guide' && (
          <GuideTab
            settings={settings}
            userKey={userKey}
            options={options}
            resources={resources}
            onGoToInstall={() => switchTab('install')}
          />
        )}

        {activeTab === 'user' && (
          <UserTab
            settings={settings}
            userKey={userKey}
            servers={servers}
            onGoToInstall={() => switchTab('install')}
            onSignOut={onSignOut}
          />
        )}

        <footer className="mt-8 pb-2 text-center text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-500 dark:text-zinc-600">
          {settings.footerLabel}
        </footer>
      </main>

      {/* Persistent Floating Bottom 5-Tab Navigation Bar */}
      <nav
        aria-label="Console navigation"
        className="safe-pb fixed inset-x-0 bottom-0 z-50 px-2.5 sm:px-4 pointer-events-none"
      >
        <div className="pointer-events-auto relative mx-auto max-w-xl rounded-[26px] border border-zinc-200/90 bg-white/95 px-1.5 py-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.18)] backdrop-blur-xl dark:border-[#2e2226] dark:bg-[#110e12]/95 dark:shadow-[0_18px_50px_rgba(0,0,0,0.75)]">
          <div className="grid grid-cols-5 items-end">
            {/* FUNCTIONS */}
            <button
              type="button"
              onClick={() => switchTab('functions')}
              aria-current={activeTab === 'functions' ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 transition-all cursor-pointer touch-manipulation ${
                activeTab === 'functions'
                  ? 'bg-red-500/12 text-red-600 dark:bg-amber-500/12 dark:text-amber-400'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {activeTab === 'functions' && (
                <span className="absolute -top-1.5 h-[3px] w-8 rounded-full bg-gradient-to-r from-amber-400 to-red-500" />
              )}
              <Layers className="h-5 w-5" aria-hidden="true" />
              <span className="text-[9.5px] font-bold tracking-[0.08em] uppercase">
                FUNCTIONS
              </span>
            </button>

            {/* SKIN */}
            <button
              type="button"
              onClick={() => switchTab('skin')}
              aria-current={activeTab === 'skin' ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 transition-all cursor-pointer touch-manipulation ${
                activeTab === 'skin'
                  ? 'bg-red-500/12 text-red-600 dark:bg-amber-500/12 dark:text-amber-400'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {activeTab === 'skin' && (
                <span className="absolute -top-1.5 h-[3px] w-8 rounded-full bg-gradient-to-r from-amber-400 to-red-500" />
              )}
              <Shirt className="h-5 w-5" aria-hidden="true" />
              <span className="text-[9.5px] font-bold tracking-[0.08em] uppercase">
                SKIN
              </span>
            </button>

            {/* INSTALL (Raised Center Power Button) */}
            <div className="flex flex-col items-center justify-end pb-1">
              <button
                type="button"
                onClick={() => switchTab('install')}
                aria-current={activeTab === 'install' ? 'page' : undefined}
                aria-label="Install VPN"
                className={`crimson-fab -mt-8 flex h-[58px] w-[58px] items-center justify-center rounded-full border-2 text-white transition-transform duration-150 active:scale-95 cursor-pointer touch-manipulation ${
                  activeTab === 'install'
                    ? 'border-amber-300 scale-105'
                    : 'border-white/70 dark:border-[#24161a]'
                }`}
              >
                <Power className="h-6 w-6 stroke-[2.4]" aria-hidden="true" />
              </button>
              <span
                className={`mt-1 text-[9.5px] font-extrabold tracking-[0.08em] uppercase ${
                  activeTab === 'install'
                    ? 'text-red-600 dark:text-amber-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                INSTALL
              </span>
            </div>

            {/* GUIDE */}
            <button
              type="button"
              onClick={() => switchTab('guide')}
              aria-current={activeTab === 'guide' ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 transition-all cursor-pointer touch-manipulation ${
                activeTab === 'guide'
                  ? 'bg-red-500/12 text-red-600 dark:bg-amber-500/12 dark:text-amber-400'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {activeTab === 'guide' && (
                <span className="absolute -top-1.5 h-[3px] w-8 rounded-full bg-gradient-to-r from-amber-400 to-red-500" />
              )}
              <BookOpen className="h-5 w-5" aria-hidden="true" />
              <span className="text-[9.5px] font-bold tracking-[0.08em] uppercase">
                GUIDE
              </span>
            </button>

            {/* USER */}
            <button
              type="button"
              onClick={() => switchTab('user')}
              aria-current={activeTab === 'user' ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 transition-all cursor-pointer touch-manipulation ${
                activeTab === 'user'
                  ? 'bg-red-500/12 text-red-600 dark:bg-amber-500/12 dark:text-amber-400'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {activeTab === 'user' && (
                <span className="absolute -top-1.5 h-[3px] w-8 rounded-full bg-gradient-to-r from-amber-400 to-red-500" />
              )}
              <User className="h-5 w-5" aria-hidden="true" />
              <span className="text-[9.5px] font-bold tracking-[0.08em] uppercase">
                USER
              </span>
            </button>
          </div>
        </div>
      </nav>
    </div>
  );
}
