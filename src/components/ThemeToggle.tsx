import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  theme: 'light' | 'dark';
  onChange: (theme: 'light' | 'dark') => void;
  compact?: boolean;
}

export function ThemeToggle({ theme, onChange, compact = false }: ThemeToggleProps) {
  if (compact) {
    return (
      <button
        type="button"
        onClick={() => onChange(theme === 'dark' ? 'light' : 'dark')}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 shadow-xs transition-colors hover:border-red-400 hover:text-red-600 dark:border-zinc-800 dark:bg-[#14141b] dark:text-zinc-200 dark:hover:border-red-500/60 dark:hover:text-amber-300 cursor-pointer touch-manipulation"
      >
        {theme === 'dark' ? (
          <Sun className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Day or night theme"
      className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white/95 p-1 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-[#13131a]/95"
    >
      <button
        type="button"
        aria-pressed={theme === 'light'}
        onClick={() => onChange('light')}
        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
          theme === 'light'
            ? 'crimson-cta text-white shadow-sm'
            : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
        }`}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Day</span>
      </button>
      <button
        type="button"
        aria-pressed={theme === 'dark'}
        onClick={() => onChange('dark')}
        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
          theme === 'dark'
            ? 'crimson-cta text-white shadow-sm'
            : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
        }`}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Night</span>
      </button>
    </div>
  );
}
