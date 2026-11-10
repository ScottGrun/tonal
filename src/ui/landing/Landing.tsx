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

const NOTES = [
  {
    title: 'Free, and a hobby',
    text: 'Made by one person for their own playlists and their friends’. No ads, no TONAL account, no tracking.',
  },
  {
    title: 'Your playlist stays as it is',
    text: 'Results are saved as a new private playlist. The original is never edited or reordered.',
  },
  {
    title: 'What it asks Spotify for',
    text: 'Permission to read your playlists, create new ones, and play music in this browser. Sign-in happens on Spotify, so TONAL never sees your password.',
  },
  {
    title: 'Where the sound data comes from',
    text: 'The ReccoBeats catalogue. Songs it does not know are analysed from 30-second previews, which takes a few minutes for a big playlist the first time. Analysed songs have no key and a less certain tempo, and a few may end up with no data at all.',
  },
  {
    title: 'Kept in your browser',
    text: 'Your sign-in and the sound data are stored in this browser, not on a TONAL server. The only server piece is a small relay that looks up song previews on Deezer; it never sees your Spotify account.',
  },
  {
    title: 'Playback needs Premium',
    text: 'Spotify only plays full tracks in the browser for Premium accounts. Filtering and saving work without it.',
  },
];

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
            <p className={s.eyebrow}>For your Spotify playlists</p>
            <h1 id="landing-title" className={s.h1}>
              Tune a playlist by how it sounds.
            </h1>
            <p className={s.lead}>
              TONAL places every song in one of your playlists on eight faders: tempo, key, energy, danceability,
              mood, acousticness, loudness and vocals. Narrow the ranges, keep what fits, and save it as a new
              playlist.
            </p>
            <SignIn />
            <p className={s.trust}>
              Sign-in happens on Spotify, so TONAL never sees your password. Your original playlists are never
              changed.
            </p>
          </div>
          <figure className={s.heroFig}>
            <FaderDemo />
            <figcaption className={s.figcap}>
              A made-up playlist of 60 songs. Only songs inside every orange range are kept.
            </figcaption>
          </figure>
        </section>

        <section className={s.section} aria-labelledby="landing-dims">
          <div className={s.sectionHead}>
            <p className={s.eyebrow}>01 · The eight faders</p>
            <h2 id="landing-dims" className={s.h2}>
              What each one measures
            </h2>
            <p className={s.sub}>Every song gets a value on all eight. The strips show the same 60 songs as above.</p>
          </div>
          <Dimensions />
        </section>

        <section className={`${s.section} ${s.split}`} aria-labelledby="landing-ref">
          <div className={s.splitCopy}>
            <p className={s.eyebrow}>02 · More like this</p>
            <h2 id="landing-ref" className={s.h2}>
              Start from a song you like.
            </h2>
            <p className={s.body}>
              Right-click any song, or long-press it on a touchscreen, and choose <em>Use as reference</em>. The
              playlist re-sorts by how close each song sounds to it, and the faders move to the range around it,
              ready to widen or tighten.
            </p>
            <p className={s.body}>
              Every song also has a sound profile: a plain description, six bars for how it sounds, and its
              closest matches with the reasons, such as the same key or a tempo within a few BPM.
            </p>
          </div>
          <div className={s.splitFig}>
            <ProfileDemo />
          </div>
        </section>

        <section className={s.section} aria-labelledby="landing-notes">
          <div className={s.sectionHead}>
            <p className={s.eyebrow}>03 · Good to know</p>
            <h2 id="landing-notes" className={s.h2}>
              The small print, in plain words
            </h2>
          </div>
          <ul className={s.notes}>
            {NOTES.map((n) => (
              <li key={n.title} className={s.note}>
                <h3 className={s.h3}>{n.title}</h3>
                <p className={s.noteText}>{n.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className={s.closing} aria-labelledby="landing-close">
          <h2 id="landing-close" className={s.closeTitle}>
            Bring a playlist you know well.
          </h2>
          <p className={s.body}>It is a good way to hear it again.</p>
          <SignIn />
        </section>
      </main>

      <footer className={s.footer}>
        <span>TONAL · a hobby project</span>
        <span>Sound data from ReccoBeats · previews from Deezer</span>
      </footer>
    </div>
  );
}
