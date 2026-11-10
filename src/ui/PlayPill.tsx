import type { Track } from '../domain';
import { usePlayer } from '../player/store';
import { hasPlaybackScopes, login } from '../spotify/auth';
import s from './PlayPill.module.css';

/** Hero play pill, or the reason playback is unavailable. */
export default function PlayPill({ track }: { track: Track }) {
  const status = usePlayer((p) => p.status);
  const isCurrent = usePlayer((p) => p.currentTrackId === track.id);
  const paused = usePlayer((p) => p.paused);
  const toggle = usePlayer((p) => p.toggle);

  if (status === 'premium-required') return <span className={s.note}>Playback needs Spotify Premium</span>;
  if (status === 'unsupported') return <span className={s.note}>Playback is not supported in this browser</span>;
  if (status === 'needs-reauth' || !hasPlaybackScopes()) {
    return (
      <button type="button" className={s.link} onClick={() => void login()}>
        Sign in again to enable playback
      </button>
    );
  }
  const loading = status === 'loading' && isCurrent;
  const playing = isCurrent && !paused;
  return (
    <>
      {status === 'error' && isCurrent && <span className={s.note}>Could not start playback</span>}
      <button type="button" className={s.pill} disabled={loading} onClick={() => void toggle(track)}>
        {loading ? 'Connecting…' : playing ? '❚❚ Pause' : '▶ Play'}
      </button>
    </>
  );
}
