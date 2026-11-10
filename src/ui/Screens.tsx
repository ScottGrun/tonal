import type { ReactNode } from 'react';
import { login } from '../spotify/auth';
import s from './Screens.module.css';
import { SignInTutorial } from './SignInTutorial';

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
    <main className={s.loginPage}>
      <div className={s.hero}>
      <div className={s.wordmark}>TONAL</div>
      <div className={s.bars} aria-hidden="true">
        {[0.3, 0.55, 0.4, 0.8, 0.62, 0.35, 0.7, 0.48].map((h, i) => (
          <span key={i} className={s.bar} style={{ ['--h' as string]: h }} />
        ))}
      </div>
      <h1 className={s.headline}>Tune your Spotify playlists by how they sound.</h1>
      <p className={s.copy}>
        Open a playlist, narrow it down by tempo, energy, mood and more, and save the result as a new playlist.
        Your original stays untouched.
      </p>
      <button className={`${s.btn} ${s.btnLg}`} onClick={() => void login()}>
        Sign in with Spotify
      </button>
      <p className={s.trust}>
        Sign-in happens on Spotify, so TONAL never sees your password. It only asks to read your playlists,
        create new ones, and play music in this browser.
      </p>
      </div>
      <SignInTutorial />
    </main>
  );
}
