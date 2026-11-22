import { useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store';
import s from './Screens.module.css';

const num = (n: number) => n.toLocaleString('en-US');

/** Album covers fading in as pages arrive. Only this component subscribes to the art list. */
const MIN_TILE = 56;
const MAX_TILE = 220;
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

/** Tracks per Spotify playlist-items page; the first page tells us how often covers repeat. */
const FIRST_PAGE = 50;

/**
 * Wall size from the viewport, fixed for the life of the loading screen so nothing shifts. Tiles are as
 * small as possible while the wall still has no more slots than the covers we expect (estimated from
 * the first page's unique-album ratio), so small playlists get a few big tiles instead of repeats.
 */
function makeWall(expectedTracks: number, firstUnique: number) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const sample = Math.max(1, Math.min(FIRST_PAGE, expectedTracks || FIRST_PAGE));
  const expectedCovers = Math.max(firstUnique, Math.round((firstUnique / sample) * Math.max(expectedTracks, sample)));
  const dims = (tile: number) => ({ cols: Math.ceil(w / (tile + GAP)) + 1, rows: Math.ceil(h / (tile + GAP)) + 2 });
  let tile = MIN_TILE;
  while (tile < MAX_TILE) {
    const { cols, rows } = dims(tile);
    if (cols * rows <= expectedCovers) break;
    tile += 4;
  }
  tile = Math.min(tile, MAX_TILE);
  const { cols, rows } = dims(tile);
  return { tile, cols, rows, order: permutation(cols * rows) };
}

type SlotState = { slots: (string | null)[]; dup: boolean[]; uses: Map<string, number>; placed: number };

/**
 * Slot assignment that never moves a tile: each new unique cover takes an empty slot (in shuffled order),
 * or, once the wall is full, replaces a repeat (the most-repeated cover first). Remaining empty slots are
 * then filled with the least-used covers, avoiding ones already in the same column, so repeats are rare
 * and spread out. Mutates `st` in place.
 */
function assignSlots(st: SlotState, art: string[], order: number[], rows: number) {
  const { slots, dup, uses } = st;
  const use = (url: string, d: number) => uses.set(url, (uses.get(url) ?? 0) + d);
  for (; st.placed < art.length; st.placed++) {
    const url = art[st.placed];
    let target: number | undefined = order.find((k) => slots[k] === null);
    if (target === undefined) {
      let worst = 1;
      for (const k of order) {
        const n = dup[k] ? (uses.get(slots[k]!) ?? 0) : 0;
        if (n > worst) {
          worst = n;
          target = k;
        }
      }
    }
    if (target === undefined) break; // wall is full of unique covers
    if (slots[target]) use(slots[target]!, -1);
    slots[target] = url;
    dup[target] = false;
    use(url, 1);
  }
  if (!art.length) return;
  for (const k of order) {
    if (slots[k] !== null) continue;
    const col = Math.floor(k / rows);
    const inCol = new Set(slots.slice(col * rows, col * rows + rows));
    let best: string | null = null;
    let bestScore = Infinity;
    for (const url of art) {
      const score = (uses.get(url) ?? 0) * 2 + (inCol.has(url) ? 1000 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = url;
        if (score === 0) break;
      }
    }
    slots[k] = best;
    dup[k] = true;
    use(best!, 1);
  }
}

/**
 * Full-screen wall of tiles behind the progress text. The wall is sized once, when the first page of
 * covers arrives, then tiles only ever change image in place (with a fade), so nothing shifts.
 * Only this component subscribes to the art list.
 */
function Waterfall() {
  const art = useStore((st) => st.loadArt);
  const expected = useStore((st) => st.playlists.find((p) => p.id === st.activePlaylistId)?.trackCount ?? 0);
  if (!art.length) return <div className={s.waterfall} aria-hidden="true" />;
  return <Wall art={art} expected={expected} />;
}

function Wall({ art, expected }: { art: string[]; expected: number }) {
  const [{ tile, cols, rows, order }] = useState(() => makeWall(expected, art.length));
  const state = useRef<SlotState | null>(null);
  const slotArt = useMemo(() => {
    if (!state.current)
      state.current = { slots: Array(order.length).fill(null), dup: Array(order.length).fill(false), uses: new Map(), placed: 0 };
    assignSlots(state.current, art, order, rows);
    return [...state.current.slots];
  }, [art, order, rows]);
  return (
    <div className={s.waterfall} aria-hidden="true" style={{ ['--tile' as string]: `${tile}px` }}>
      {Array.from({ length: cols }, (_, c) => (
        <div
          key={c}
          className={s.wfCol}
          style={{ ['--c' as string]: c, ['--h' as string]: `${rows * (tile + GAP)}px`, ['--dur' as string]: `${60 + (c % 3) * 12}s` }}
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
      else void st.init();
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
