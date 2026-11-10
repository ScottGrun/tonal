import { login } from '../../spotify/auth';
import { setThemePref, useTheme } from '../theme';
import { Dimensions } from './Dimensions';
import { FaderDemo } from './FaderDemo';
import { ProfileDemo } from './ProfileDemo';
import s from './Landing.module.css';

function SignIn() {
  return (
    <button type="button" className={s.btn} onClick={() => void login()}>
      Sign in with Spotify
    </button>
  );
}

function ThemeToggle() {
  const dark = useTheme() === 'dark';
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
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
  );
}

/** Signed-out landing page. */
export function Landing() {
  return (
    <div className={s.page}>
      <header className={s.masthead}>
        <span className={s.wordmark}>TONAL</span>
        <span className={s.mastNote}>A playlist sound tuner</span>
        <ThemeToggle />
      </header>

      <main>
        <section className={s.hero} aria-labelledby="landing-title">
          <div className={s.heroCopy}>
            <p className={s.eyebrow}>For Spotify playlists</p>
            <h1 id="landing-title" className={s.h1}>
              Tune a playlist by how it sounds.
            </h1>
            <p className={s.lead}>
              TONAL puts every song in a playlist on eight faders: tempo, key, energy, danceability, mood,
              acousticness, loudness and vocals vs. instrumental. Narrow the ranges to keep the songs that fit, then
              save them as a new playlist.
            </p>
            <SignIn />
            <p className={s.trust}>
              You sign in on Spotify, so TONAL never sees your password. Your original playlist isn’t touched.
            </p>
          </div>
          <figure className={s.heroFig}>
            <FaderDemo />
            <figcaption className={s.figcap}>
              A made-up playlist of 60 songs. Only songs inside every orange range stay in.
            </figcaption>
          </figure>
        </section>

        <section className={s.section} aria-labelledby="landing-dims">
          <div className={s.sectionHead}>
            <p className={s.eyebrow}>01 · The eight faders</p>
            <h2 id="landing-dims" className={s.h2}>
              What each fader measures
            </h2>
            <p className={s.sub}>Each song gets a value on all eight. These strips show the same 60 songs as the demo above.</p>
          </div>
          <Dimensions />
        </section>

        <section className={`${s.section} ${s.split}`} aria-labelledby="landing-ref">
          <div className={s.splitCopy}>
            <p className={s.eyebrow}>02 · More like this</p>
            <h2 id="landing-ref" className={s.h2}>
              Start from a song you like
            </h2>
            <p className={s.body}>
              Right-click a song (long-press on a touchscreen) and choose <em>Use as reference</em>. The playlist
              re-sorts by how close each song sounds to it, and the faders jump to the range around it so you can
              widen or tighten from there.
            </p>
            <p className={s.body}>
              Every song also has a sound profile page: a short description, six bars showing how it sounds, and
              its closest matches with the reasons, like the same key or a similar tempo.
            </p>
          </div>
          <div className={s.splitFig}>
            <ProfileDemo />
          </div>
        </section>

        <section className={s.closing} aria-labelledby="landing-close">
          <h2 id="landing-close" className={s.closeTitle}>
            Try it on a playlist you know well.
          </h2>
          <p className={s.body}>Sign in with Spotify and pick one.</p>
          <SignIn />
        </section>
      </main>

      <footer className={s.footer}>
        <span>TONAL · a hobby project</span>
        <span>Sound data from ReccoBeats, previews from Deezer</span>
      </footer>
    </div>
  );
}
