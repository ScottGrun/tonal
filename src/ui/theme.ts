import { useSyncExternalStore } from 'react';

export type ThemePref = 'light' | 'dark' | 'auto';
export type Theme = 'light' | 'dark';

const KEY = 'tonal:theme';
const THEME_COLOR = { light: '#efe9df', dark: '#171512' } as const;
const listeners = new Set<() => void>();
const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    /* storage unavailable */
  }
  return 'auto';
}

let pref: ThemePref = readPref();

function resolve(p: ThemePref): Theme {
  return p === 'auto' ? (media?.matches ? 'dark' : 'light') : p;
}

/** Writes data-theme on <html> and the theme-color meta. The inline script in index.html does the same before first paint. */
function apply() {
  const theme = resolve(pref);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  listeners.forEach((l) => l());
}

media?.addEventListener('change', () => {
  if (pref === 'auto') apply();
});

export function setThemePref(next: ThemePref) {
  pref = next;
  try {
    if (next === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    /* storage unavailable */
  }
  apply();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useThemePref = () => useSyncExternalStore(subscribe, () => pref);
/** The resolved theme, so canvas drawing can redraw when it flips. */
export const useTheme = () => useSyncExternalStore(subscribe, () => resolve(pref));
