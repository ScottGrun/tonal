import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const KEY = 'tonal:theme';
const THEME_COLOR = { light: '#efe9df', dark: '#171512' } as const;
const listeners = new Set<() => void>();

/** Stored explicit choice; anything else (nothing stored, or an old "auto") is light. */
function readTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    /* storage unavailable */
  }
  return 'light';
}

let theme: Theme = readTheme();

/** Writes data-theme on <html> and the theme-color meta. The inline script in index.html does the same before first paint. */
function apply() {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  listeners.forEach((l) => l());
}

export function setThemePref(next: Theme) {
  theme = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage unavailable */
  }
  apply();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The resolved theme, so canvas drawing can redraw when it flips. */
export const useTheme = () => useSyncExternalStore(subscribe, () => theme);
