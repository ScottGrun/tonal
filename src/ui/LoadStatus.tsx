import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import s from './Screens.module.css';

const num = (n: number) => n.toLocaleString('en-US');

/** Album covers fading in as pages arrive. Only this component subscribes to the art list. */
const TILE = 56;
const GAP = 10;

/** Deterministic shuffle so covers land scattered across the wall, always in the same slots. */
function permutation(n: number): number[] {
  const p = Array.from({ length: n }, (_, i) => i);
  let seed = 7;
  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p;
}

/** Wall size from the viewport, fixed for the life of the loading screen so nothing shifts. */
function useWall() {
  const [wall] = useState(() => {
    const cols = Math.ceil(window.innerWidth / (TILE + GAP)) + 1;
    const rows = Math.ceil(window.innerHeight / (TILE + GAP)) + 2;
    return { cols, rows, order: permutation(cols * rows) };
  });
  return wall;
}

/**
 * Full-screen wall of placeholder tiles behind the progress text. Each arriving cover takes the next slot
 * of a fixed shuffled order and fades in there, so existing tiles never move or change (no layout shift).
 * Only this component subscribes to the art list.
 */
function Waterfall() {
  const art = useStore((st) => st.loadArt);
  const { cols, rows, order } = useWall();
  const slotArt = useMemo(() => {
    const m = new Map<number, string>();
    art.forEach((url, i) => {
      if (i < order.length) m.set(order[i], url);
    });
    return m;
  }, [art, order]);
  return (
    <div className={s.waterfall} aria-hidden="true">
      {Array.from({ length: cols }, (_, c) => (
        <div key={c} className={s.wfCol} style={{ ['--c' as string]: c, ['--o' as string]: c % 2 }}>
          {Array.from({ length: rows }, (_, r) => {
            const url = slotArt.get(c * rows + r);
            return (
              <span key={r} className={s.cover}>
                {url && (
                  <img
                    src={url}
                    alt=""
                    loading="eager"
                    decoding="async"
                    onLoad={(e) => e.currentTarget.classList.add(s.loaded)}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
              </span>
            );
          })}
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
