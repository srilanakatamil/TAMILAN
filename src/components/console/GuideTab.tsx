import { Download, Layers, Power } from 'lucide-react';
import type {
  AccessKeyRecord,
  ConsoleOption,
  PortalResource,
  PortalSettings,
} from '../../types/portal';
import { getFunctionIcon, RiskBadge } from './consoleUi';
import { ResourcesPanel } from './ResourcesPanel';

interface GuideTabProps {
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  options: ConsoleOption[];
  resources: PortalResource[];
  onGoToInstall: () => void;
}

export function GuideTab({
  settings,
  userKey,
  options,
  resources,
  onGoToInstall,
}: GuideTabProps) {
  return (
    <div className="space-y-4">
      <div>
        <p className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] uppercase text-red-600 dark:text-amber-400">
          <span className="h-[2px] w-4 rounded bg-red-500 dark:bg-amber-400" />
          GUIDE
        </p>
        <h1 className="mt-1 font-display text-[28px] sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-none">
          Simple <span className="crimson-text-gradient">guide</span>
        </h1>
      </div>

      {/* 3 Step Cards */}
      <div className="space-y-3">
        {/* STEP 01 */}
        <article className="flex items-center gap-4 rounded-[24px] border border-zinc-200 bg-white p-4 dark:border-[#2a2228] dark:bg-[#120f14]">
          <div className="flex h-[84px] w-[84px] sm:h-[94px] sm:w-[94px] shrink-0 flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-50 p-2 dark:border-[#251f26] dark:bg-[#0b090d]">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl crimson-cta text-white shadow-[0_6px_18px_rgba(220,38,38,0.4)]">
              <Download className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="mt-2.5 h-1.5 w-14 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-amber-400 to-red-500" />
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-red-600 dark:text-amber-400">
              STEP 01
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-zinc-950 dark:text-white">
              Install Happ
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Get Happ from your phone&apos;s store. It is the app that opens your profile.
            </p>
          </div>
        </article>

        {/* STEP 02 */}
        <article className="flex items-center gap-4 rounded-[24px] border border-zinc-200 bg-white p-4 dark:border-[#2a2228] dark:bg-[#120f14]">
          <div className="relative flex h-[84px] w-[84px] sm:h-[94px] sm:w-[94px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 p-1.5 dark:border-[#251f26] dark:bg-[#0b090d]">
            <span className="crimson-cta rounded-full px-2 py-1 text-[7.5px] font-extrabold tracking-[0.04em] uppercase text-white shadow-[0_6px_18px_rgba(220,38,38,0.4)] whitespace-nowrap">
              INSTALL
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3 bottom-3 h-7 w-7 rounded-full border-2 border-white/80 bg-white/10"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-red-600 dark:text-amber-400">
              STEP 02
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-zinc-950 dark:text-white">
              Install config
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Open <strong>Install</strong>, then tap <strong>Install Config</strong>. Happ opens and imports it for you.
            </p>
          </div>
        </article>

        {/* STEP 03 */}
        <article className="flex items-center gap-4 rounded-[24px] border border-zinc-200 bg-white p-4 dark:border-[#2a2228] dark:bg-[#120f14]">
          <div className="flex h-[84px] w-[84px] sm:h-[94px] sm:w-[94px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border border-zinc-200 bg-zinc-50 p-2 dark:border-[#251f26] dark:bg-[#0b090d]">
            <div className="flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-800 dark:bg-[#131016]">
              <span className="text-[7px] font-bold text-zinc-600 dark:text-zinc-300">AIMBOT</span>
              <span className="flex h-3 w-5 items-center justify-end rounded-full crimson-cta p-0.5">
                <span className="h-2 w-2 rounded-full bg-white" />
              </span>
            </div>
            <div className="flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-800 dark:bg-[#131016]">
              <span className="text-[7px] font-bold text-zinc-500">MARKER</span>
              <span className="flex h-3 w-5 items-center justify-start rounded-full bg-zinc-300 p-0.5 dark:bg-zinc-700">
                <span className="h-2 w-2 rounded-full bg-white" />
              </span>
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-red-600 dark:text-amber-400">
              STEP 03
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-zinc-950 dark:text-white">
              Flip a switch
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Open <strong>Functions</strong> and switch on what you need. Red is on, grey is off.
            </p>
          </div>
        </article>
      </div>

      {/* Go to Install CTA */}
      <button
        type="button"
        onClick={onGoToInstall}
        className="crimson-cta flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-red-600/30 transition-transform active:scale-[0.99] cursor-pointer touch-manipulation"
      >
        <Power className="h-4 w-4" aria-hidden="true" />
        <span>Go to Install</span>
      </button>

      {/* What each function does */}
      <section className="rounded-[24px] border border-zinc-200 bg-white p-4 sm:p-5 dark:border-[#2a2228] dark:bg-[#120f14]">
        <div className="flex items-center gap-2 border-b border-zinc-200/80 pb-3.5 dark:border-zinc-800/80">
          <Layers className="h-4 w-4 text-red-600 dark:text-amber-400" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
            What each function does
          </h2>
        </div>

        <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {options.map((opt) => {
            const Icon = getFunctionIcon(opt.key);
            return (
              <div key={opt.id} className="flex items-start gap-3.5 py-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/25 bg-red-500/10 text-red-600 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-400">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                      {opt.name}
                    </h3>
                    <RiskBadge tag={opt.riskTag} />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {opt.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <ResourcesPanel
        resources={resources}
        settings={settings}
        userKey={userKey}
        target="guide"
      />
    </div>
  );
}
