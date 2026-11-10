import type { ReactNode } from 'react';
import { login } from '../spotify/auth';
import s from './Screens.module.css';

export function PageMessage({ children }: { children: ReactNode }) {
  return (
    <div className={s.center}>
      <div className={s.wordmark}>TONAL</div>
      <p className={s.copy}>{children}</p>
    </div>
  );
}

export function LoginScreen() {
  const missing = !import.meta.env.VITE_SPOTIFY_CLIENT_ID;
  if (missing) {
    return (
      <div className={s.center}>
        <div className={s.wordmark}>TONAL</div>
        <p className={s.copy}>
          Setup needed: <span className={s.code}>VITE_SPOTIFY_CLIENT_ID</span> is not set. Create a Spotify app,
          add <span className={s.code}>{location.origin}/callback</span> as a redirect URI, put its client ID in
          a <span className={s.code}>.env.local</span> file, then restart the dev server.
        </p>
      </div>
    );
  }
  return (
    <div className={s.center}>
      <div className={s.wordmark}>TONAL</div>
      <p className={s.copy}>Tune any of your playlists by how the songs sound, then save the result.</p>
      <button className={s.btn} onClick={() => void login()}>
        Sign in with Spotify
      </button>
    </div>
  );
}
