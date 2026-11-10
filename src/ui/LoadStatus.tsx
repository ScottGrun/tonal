import { useStore } from '../state/store';
import s from './Screens.module.css';

const num = (n: number) => n.toLocaleString('en-US');

const COLS = 5;
const ROWS = 6;
const SLOTS = COLS * ROWS;

/** Album covers fading in as pages arrive. Only this component subscribes to the art list. */
function Waterfall() {
  const art = useStore((st) => st.loadArt);
  const shown = art.slice(0, SLOTS);
  const cols: { url: string | null; i: number }[][] = Array.from({ length: COLS }, () => []);
  for (let i = 0; i < SLOTS; i++) {
    const url = shown[i] ?? null;
    // Empty slots only render as placeholders before the first page arrives.
    if (url || shown.length === 0) cols[i % COLS].push({ url, i });
  }
  return (
    <div className={s.waterfall} aria-hidden="true">
      {cols.map((col, c) => (
        <div key={c} className={s.wfCol} style={{ ['--c' as string]: c, ['--o' as string]: c % 2 }}>
          {col.map(({ url, i }) =>
            url ? (
              <img
                key={url}
                className={s.cover}
                src={url}
                alt=""
                loading="eager"
                decoding="async"
                style={{ animationDelay: `${(i % 6) * 40}ms` }}
                onError={(e) => {
                  e.currentTarget.style.visibility = 'hidden';
                }}
              />
            ) : (
              <span key={`p${i}`} className={`${s.cover} ${s.placeholder}`} />
            ),
          )}
        </div>
      ))}
    </div>
  );
}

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
      <div className={`${s.panel} ${s.panelFill}`}>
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
    <div className={`${s.panel} ${s.panelFill}`} role="status" aria-live="polite">
      {loadStatus === 'loading' && <Waterfall />}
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
