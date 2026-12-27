interface BrandMarkProps {
  primary: string;
  accent: string;
  subtitle?: string;
  size?: 'md' | 'sm';
}

export function BrandMark({ primary, accent, subtitle, size = 'md' }: BrandMarkProps) {
  const iconBox = size === 'sm' ? 'h-9 w-9' : 'h-12 w-12';
  const titleSize = size === 'sm' ? 'text-[14px] sm:text-[15px]' : 'text-xl';
  const gradId = size === 'sm' ? 'tamilanRingSm' : 'tamilanRingMd';
  const coreId = size === 'sm' ? 'tamilanCoreSm' : 'tamilanCoreMd';
  const letterId = size === 'sm' ? 'tamilanLetterSm' : 'tamilanLetterMd';

  return (
    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
      <div
        className={`${iconBox} relative shrink-0 rounded-full shadow-[0_0_16px_rgba(239,68,68,0.3)]`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full block" fill="none">
          <defs>
            <linearGradient id={gradId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="48%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#B91C1C" />
            </linearGradient>
            <radialGradient id={coreId} cx="32" cy="24" r="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3B0D14" />
              <stop offset="60%" stopColor="#1B090D" />
              <stop offset="100%" stopColor="#0E0608" />
            </radialGradient>
            <linearGradient id={letterId} x1="20" y1="18" x2="44" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
          </defs>

          {/* Outer circular crimson-gold ring */}
          <circle cx="32" cy="32" r="30.5" fill={`url(#${coreId})`} stroke={`url(#${gradId})`} strokeWidth="2.8" />

          {/* Subtle precision inner ring */}
          <circle
            cx="32"
            cy="32"
            r="25"
            stroke="#EF4444"
            strokeOpacity="0.32"
            strokeWidth="1.1"
          />

          {/* Clean geometric "T" monogram */}
          <path
            d="M17.5 19.5H46.5L43.2 26.2H35.6V43.5L32 47L28.4 43.5V26.2H20.8L17.5 19.5Z"
            fill={`url(#${letterId})`}
          />

          {/* Crisp top highlight bar */}
          <path
            d="M21 21.5H43"
            stroke="#FFFBEB"
            strokeOpacity="0.6"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="min-w-0">
        <p
          className={`font-display ${titleSize} font-extrabold tracking-[0.06em] text-zinc-900 dark:text-white leading-none truncate`}
        >
          <span>{primary}</span>
          {accent && (
            <span className="ml-1.5 text-red-600 dark:text-amber-400">{accent}</span>
          )}
        </p>
        {subtitle && (
          <p className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-zinc-500 dark:text-zinc-400 uppercase leading-none truncate">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
