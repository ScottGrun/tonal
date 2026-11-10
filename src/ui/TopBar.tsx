import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../state/store';
import { setThemePref, useTheme } from './theme';
import s from './TopBar.module.css';

export function TopBar({ left }: { left: ReactNode }) {
  const navigate = useNavigate();
  const dark = useTheme() === 'dark';
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  const signOut = useStore((st) => st.signOut);
  return (
    <header className={s.bar}>
      <div className={s.wordmark}>TONAL</div>
      {left}
      <button
        type="button"
        className={s.themeBtn}
        aria-label={label}
        title={label}
        onClick={() => setThemePref(dark ? 'light' : 'dark')}
      >
        {dark ? (
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="2.75" />
            <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M13.5 9.6A5.8 5.8 0 0 1 6.4 2.5a5.8 5.8 0 1 0 7.1 7.1z" />
          </svg>
        )}
      </button>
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
