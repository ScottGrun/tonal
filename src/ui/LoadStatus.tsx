import { useMemo, useRef, useState } from 'react';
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
 * Slot assignment that never moves a tile: each new unique cover takes an empty slot (in shuffled order),
 * or, once the wall is full, replaces a slot that only holds a repeat. Remaining empty slots are then
 * filled with repeats of covers we already have, so the wall is never patchy. Mutates `st` in place.
 */
function assignSlots(st: { slots: (string | null)[]; dup: boolean[]; placed: number }, art: string[], order: number[]) {
  const { slots, dup } = st;
  for (; st.placed < art.length; st.placed++) {
    const url = art[st.placed];
    const empty = order.find((k) => slots[k] === null);
    const target = empty ?? order.find((k) => dup[k]);
    if (target === undefined) break; // wall is full of unique covers
    slots[target] = url;
    dup[target] = false;
  }
  if (!art.length) return;
  let n = 0;
  for (const k of order) {
    if (slots[k] === null) {
      slots[k] = art[n++ % art.length];
      dup[k] = true;
    }
  }
}

/**
 * Full-screen wall of tiles behind the progress text. The wall size is fixed and tiles only ever change
 * image in place (with a fade), so nothing shifts. Only this component subscribes to the art list.
 */
function Waterfall() {
  const art = useStore((st) => st.loadArt);
  const { cols, rows, order } = useWall();
  const state = useRef<{ slots: (string | null)[]; dup: boolean[]; placed: number } | null>(null);
  const slotArt = useMemo(() => {
    if (!state.current) state.current = { slots: Array(order.length).fill(null), dup: Array(order.length).fill(false), placed: 0 };
    assignSlots(state.current, art, order);
    return [...state.current.slots];
  }, [art, order]);
  return (
    <div className={s.waterfall} aria-hidden="true">
      {Array.from({ length: cols }, (_, c) => (
        <div
          key={c}
          className={s.wfCol}
          style={{ ['--c' as string]: c, ['--h' as string]: `${rows * (TILE + GAP)}px`, ['--dur' as string]: `${60 + (c % 3) * 12}s` }}
        >
          {Array.from({ length: rows * 2 }, (_, i) => {
            const r = i % rows;
            const url = slotArt[c * rows + r];
            return (
              <span key={i} className={s.cover}>
                {url && (
                  <img
                    key={url}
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
          : phase === 'genres'
            ? `Reading genres ${num(done)} / ${num(total)}`
            : `Analysing ${num(done)} / ${num(total)} tracks missing sound data`;
    pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  } else if (playlistsStatus === 'loading') {
    label = 'Loading your playlists…';
  }
  return (
    <div className={`${s.panel} ${s.panelFill}`} role="status" aria-live="polite">
      {loadStatus === 'loading' && <Waterfall />}
      <div className={s.loadText}>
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
    </div>
  );
}
