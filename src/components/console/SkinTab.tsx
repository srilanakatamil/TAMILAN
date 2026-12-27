import { Check, Palette, Shirt } from 'lucide-react';
import { SKIN_PACKS } from '../../data/seedData';
import type { AccessKeyRecord, PortalResource, PortalSettings } from '../../types/portal';
import { ResourcesPanel } from './ResourcesPanel';

interface SkinTabProps {
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  resources: PortalResource[];
  onSelectSkin: (skinId: string) => void;
}

export function SkinTab({ settings, userKey, resources, onSelectSkin }: SkinTabProps) {
  const selectedId = userKey.selectedSkinId || SKIN_PACKS[0].id;
  const activeSkin = SKIN_PACKS.find((s) => s.id === selectedId) ?? SKIN_PACKS[0];

  return (
    <div className="space-y-4">
      <div>
        <p className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] uppercase text-red-600 dark:text-amber-400">
          <span className="h-[2px] w-4 rounded bg-red-500 dark:bg-amber-400" />
          SKIN STUDIO
        </p>
        <h1 className="mt-1 font-display text-[28px] sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-none">
          Custom <span className="crimson-text-gradient">skins</span>
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
          Pick your visual finish. Active theme applies immediately across your console preview.
        </p>
      </div>

      {/* Active Preview Card */}
      <section className="overflow-hidden rounded-[26px] border border-red-500/40 bg-white p-4 sm:p-5 dark:bg-[#120f13]">
        <div
          className="relative flex items-center justify-between gap-4 overflow-hidden rounded-2xl p-5 text-white shadow-lg"
          style={{
            background: `linear-gradient(125deg, ${activeSkin.accentFrom} 0%, ${activeSkin.accentTo} 100%)`,
          }}
        >
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.1em] uppercase">
              <Palette className="h-3 w-3" aria-hidden="true" />
              Active Pack
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight truncate">
              {activeSkin.name}
            </h2>
            <p className="mt-1 text-xs text-white/90">{activeSkin.subtitle}</p>
          </div>
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
            <Shirt className="h-7 w-7 text-white" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* Skin Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {SKIN_PACKS.map((skin) => {
          const selected = skin.id === selectedId;
          return (
            <button
              key={skin.id}
              type="button"
              onClick={() => onSelectSkin(skin.id)}
              className={`group flex flex-col gap-3 rounded-[22px] border p-4 text-left transition-all cursor-pointer touch-manipulation ${
                selected
                  ? 'border-red-500 bg-red-50/70 shadow-[0_8px_24px_rgba(220,38,38,0.16)] dark:bg-[#231214]'
                  : 'border-zinc-200 bg-white hover:border-red-300 dark:border-[#2a2228] dark:bg-[#110f14] dark:hover:border-red-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className="h-10 w-24 rounded-xl shadow-inner"
                  style={{
                    background: `linear-gradient(95deg, ${skin.accentFrom}, ${skin.accentTo})`,
                  }}
                />
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-zinc-200 px-2 py-0.5 text-[9.5px] font-bold tracking-[0.08em] uppercase text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                    {skin.badge}
                  </span>
                  {selected && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full crimson-cta text-white">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  {skin.name}
                </h3>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {skin.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <ResourcesPanel
        resources={resources}
        settings={settings}
        userKey={userKey}
        target="skin"
      />
    </div>
  );
}
