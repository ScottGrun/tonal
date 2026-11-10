import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../state/store';
import { setThemePref, useThemePref, type ThemePref } from './theme';
import s from './TopBar.module.css';

const THEME_OPTIONS: ThemePref[] = ['light', 'dark', 'auto'];

export function TopBar({ left }: { left: ReactNode }) {
  const navigate = useNavigate();
  const pref = useThemePref();
  const signOut = useStore((st) => st.signOut);
  return (
    <header className={s.bar}>
      <div className={s.wordmark}>TONAL</div>
      {left}
      <div className={s.theme} role="group" aria-label="Theme">
        {THEME_OPTIONS.map((o) => (
          <button
            key={o}
            className={s.themeBtn}
            aria-pressed={pref === o}
            data-active={pref === o || undefined}
            onClick={() => setThemePref(o)}
          >
            {o}
          </button>
        ))}
      </div>
      <button
        className={s.signOut}
        onClick={() => {
          signOut();
          navigate('/');
        }}
      >
        sign out
      </button>
    </header>
  );
}

export default TopBar;
