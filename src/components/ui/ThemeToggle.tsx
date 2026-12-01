'use client';

import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useThemeStore, type Theme } from '@/lib/stores/themeStore';

const NEXT_THEME: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
const ICONS = { system: Monitor, light: Sun, dark: Moon };

const buttonClass =
  'inline-flex h-9 w-9 items-center justify-center rounded-full border border-rule text-muted transition-colors hover:border-accent hover:text-accent';

/** One button cycling system → light → dark. The stored choice is applied before paint by layout.tsx. */
export function ThemeToggle() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // The stored theme is unknown during prerendering; render a same-size placeholder until mounted.
  if (!mounted) {
    return <span aria-hidden="true" className={buttonClass} />;
  }

  const Icon = ICONS[theme];
  return (
    <button
      type="button"
      onClick={() => setTheme(NEXT_THEME[theme])}
      className={buttonClass}
      aria-label={`Theme: ${theme}`}
      title={`Theme: ${theme} (click to change)`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
    </button>
  );
}
