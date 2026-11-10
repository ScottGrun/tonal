import { useStore } from '../state/store';
import s from './Screens.module.css';

const num = (n: number) => n.toLocaleString('en-US');

/** Loading / error panel for playlist and playlist-list loading. */
export function LoadStatusPanel() {
  const loadStatus = useStore((st) => st.loadStatus);
  const playlistsStatus = useStore((st) => st.playlistsStatus);
  const progress = useStore((st) => st.loadProgress);
  const error = useStore((st) => st.error);
  const activeId = useStore((st) => st.activePlaylistId);

  if (loadStatus === 'error' || playlistsStatus === 'error') {
    const featureFail = loadStatus === 'error' && error != null && /Audio feature request failed/.test(error);
    const retry = () => {
      const st = useStore.getState();
      if (loadStatus === 'error' && activeId) void st.openPlaylist(activeId);
      else
        void st.init().then((id) => {
          if (id) void useStore.getState().openPlaylist(id);
        });
    };
    return (
      <div className={s.panel}>
        <div className={s.eyebrow}>Something went wrong</div>
        <p className={`${s.copy} ${s.err}`}>
          {featureFail
            ? 'Could not load sound data for this playlist. Check your connection and try again.'
            : (error ?? 'Unknown error')}
        </p>
        <button className={s.btn} onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  let label = 'Loading…';
  let pct = 0;
  if (loadStatus === 'loading' && progress) {
    const { phase, done, total } = progress;
    label =
      phase === 'tracks'
        ? `Loading tracks ${num(done)} / ${num(total)}`
        : phase === 'features'
          ? `Reading sound data ${num(done)} / ${num(total)}`
          : `Analysing ${num(done)} / ${num(total)} tracks missing sound data`;
    pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  } else if (playlistsStatus === 'loading') {
    label = 'Loading your playlists…';
  }
  return (
    <div className={s.panel} role="status" aria-live="polite">
      <div className={s.eyebrow}>Please wait</div>
      <div className={s.status}>{label}</div>
      <div className={s.progress}>
        <div className={s.progressFill} style={{ width: `${pct}%` }} />
      </div>
      {loadStatus === 'loading' && progress?.phase === 'analysis' && (
        <button className={s.btn} onClick={() => useStore.getState().skipGapFill()}>
          Skip the rest
        </button>
      )}
    </div>
  );
}
