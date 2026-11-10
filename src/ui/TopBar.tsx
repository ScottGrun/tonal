import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../state/store';
import s from './TopBar.module.css';

export function TopBar({ left }: { left: ReactNode }) {
  const navigate = useNavigate();
  const signOut = useStore((st) => st.signOut);
  return (
    <header className={s.bar}>
      <div className={s.wordmark}>TONAL</div>
      {left}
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
