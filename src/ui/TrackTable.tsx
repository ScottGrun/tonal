import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { displayValue, type Channel, type SortKey, type Track } from '../domain';
import { usePlayer } from '../player/store';
import { usePassing, useReferenceTrack, useSimilarityMap, useStore, useVisibleTracks } from '../state/store';
import ContextMenu from './ContextMenu';
import { useLongPress } from './useLongPress';
import s from './TrackTable.module.css';

const ROW_H = 46;
const ATTRS: Channel[] = ['energy', 'dance', 'mood', 'acoustic', 'loudness', 'instrumental'];
const ATTR_LABELS: Record<string, string> = {
  energy: 'Energy',
  dance: 'Dance',
  mood: 'Mood',
  acoustic: 'Acoustic',
  loudness: 'Loudness',
  instrumental: 'Instrumental',
};

/** Coarse per-row play state (a string, so only rows whose state changes re-render; never position). */
const usePlayMode = (id: string) =>
  usePlayer((p) =>
    p.status === 'premium-required' || p.status === 'unsupported'
      ? 'off'
      : p.currentTrackId === id
        ? p.paused
          ? 'paused'
          : 'playing'
        : 'idle',
  );

/** Cover with a hover play/pause overlay. */
const CoverPlay = memo(function CoverPlay({ track: t }: { track: Track }) {
  const mode = usePlayMode(t.id);
  const toggle = usePlayer((p) => p.toggle);
  return (
    <span className={s.cover}>
      {t.albumArt ? <img className={s.art} src={t.albumArt} alt="" loading="lazy" /> : <span className={s.art} />}
      {mode !== 'off' && (
        <button
          type="button"
          className={`${s.playBtn} ${mode === 'playing' ? s.isPlaying : mode === 'paused' ? s.isCurrent : ''}`}
          aria-label={mode === 'playing' ? `Pause ${t.title}` : `Play ${t.title}`}
          onClick={(e) => {
            e.stopPropagation(); // the row also toggles on click
            void toggle(t);
          }}
        >
          {mode === 'playing' ? '❚❚' : '▶'}
        </button>
      )}
    </span>
  );
});

interface RowProps {
  track: Track;
  top: number;
  num: number;
  pass: boolean;
  excluded: boolean;
  isRef: boolean;
  sim: number | undefined;
  showMatch: boolean;
  genreMode: boolean;
  keep: ReadonlySet<string>;
  drop: ReadonlySet<string>;
  onContext: (x: number, y: number, t: Track) => void;
}

const EMPTY_SET: ReadonlySet<string> = new Set();
const MAX_CHIPS = 4;

const GenreCell = memo(function GenreCell({
  genres, keep, drop,
}: {
  genres: string[]; keep: ReadonlySet<string>; drop: ReadonlySet<string>;
}) {
  if (genres.length === 0) return <span className={s.noGenres}>no genres</span>;
  const shown = genres.slice(0, MAX_CHIPS);
  const rest = genres.length - MAX_CHIPS;
  const restNarrow = genres.length - 2; // narrow layouts show only 2 chips
  return (
    <span className={s.genres} title={genres.join(', ')}>
      {shown.map((g, i) => (
        <span
          key={g}
          className={`${s.chip} ${keep.has(g) ? s.chipKeep : drop.has(g) ? s.chipDrop : ''} ${i >= 2 ? s.chipExtra : ''}`}
        >
          {g}
        </span>
      ))}
      {rest > 0 && <span className={`${s.chip} ${s.chipMore} ${s.moreWide}`}>+{rest}</span>}
      {restNarrow > 0 && <span className={`${s.chip} ${s.chipMore} ${s.moreNarrow}`}>+{restNarrow}</span>}
    </span>
  );
});

const Row = memo(function Row({
  track: t, top, num, pass, excluded, isRef, sim, showMatch, genreMode, keep, drop, onContext,
}: RowProps) {
  const dim = !pass;
  const mode = usePlayMode(t.id);
  const toggle = usePlayer((p) => p.toggle);
  const current = mode === 'playing' || mode === 'paused';
  const press = useLongPress((x, y) => onContext(x, y, t));
  const cls = [
    s.grid,
    showMatch ? s.withMatch : '',
    genreMode ? s.genreMode : '',
    s.row,
    isRef ? s.ref : '',
    dim ? s.dim : '',
    excluded ? s.excluded : '',
    current ? s.current : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div
      className={cls}
      style={{ transform: `translateY(${top}px)`, cursor: mode === 'off' ? undefined : 'pointer' }}
      onClick={mode === 'off' ? undefined : () => void toggle(t)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContext(e.clientX, e.clientY, t);
      }}
      {...press}
    >
      <span className={s.num}>
        {mode === 'playing' ? (
          <span className={s.eq} aria-label="Now playing">
            <i />
            <i />
            <i />
          </span>
        ) : (
          num
        )}
      </span>
      <CoverPlay track={t} />
      <span className={s.titleCell}>
        <span className={s.title}>{t.title}</span>
        <span className={s.artist}> · {t.artists.join(', ')}</span>
      </span>
      {genreMode ? (
        <GenreCell genres={t.genres} keep={keep} drop={drop} />
      ) : (
        <>
          <span className={s.mono}>{displayValue(t, 'tempo')}</span>
          <span className={s.mono}>{displayValue(t, 'key')}</span>
          {ATTRS.map((c) => (
            <span key={c} className={s.attr}>
              <span className={s.bar}>
                {t.norm && <span className={s.fill} style={{ width: `${t.norm[c] * 100}%` }} />}
              </span>
              <span className={s.attrVal}>{displayValue(t, c)}</span>
            </span>
          ))}
        </>
      )}
      {showMatch && <span className={s.match}>{isRef ? 'REF' : excluded || sim === undefined ? '—' : `${sim}%`}</span>}
    </div>
  );
});

/** Compact header labels for the number-only layout (fit a 34px column in 11px mono). */
const SHORT: Partial<Record<SortKey, string>> = {
  energy: 'NRG',
  dance: 'DNC',
  mood: 'MOOD',
  acoustic: 'ACO',
  loudness: 'LDN',
  instrumental: 'INS',
};

const COLS: { key: SortKey; label: string }[] = [
  { key: 'tempo', label: 'BPM' },
  { key: 'key', label: 'Key' },
  ...ATTRS.map((c) => ({ key: c as SortKey, label: ATTR_LABELS[c] })),
];

export default function TrackTable() {
  const tracks = useStore((st) => st.tracks);
  const sorted = useVisibleTracks();
  const searchQuery = useStore((st) => st.searchQuery);
  const setSearch = useStore((st) => st.setSearch);
  const lastRef = useRef<Track | null>(null);
  const sims = useSimilarityMap();
  const { ids, count } = usePassing();
  const excluded = useStore((st) => st.excluded);
  const ref = useReferenceTrack();
  const genreMode = useStore((st) => st.filterTab) === 'genre';
  const genreFilter = useStore((st) => st.genreFilter);
  const keepSet = useMemo(() => (genreMode ? new Set(genreFilter.keep) : EMPTY_SET), [genreMode, genreFilter.keep]);
  const dropSet = useMemo(() => (genreMode ? new Set(genreFilter.drop) : EMPTY_SET), [genreMode, genreFilter.drop]);
  const sortKey = useStore((st) => st.sortKey);
  const setSort = useStore((st) => st.setSort);
  const setReference = useStore((st) => st.setReference);
  const toggleExcluded = useStore((st) => st.toggleExcluded);
  const [menu, setMenu] = useState<{ x: number; y: number; track: Track } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const indexOf = useMemo(() => {
    // Keyed by Track object (not id) so a duplicated song shows each row's own playlist position.
    const m = new Map<Track, number>();
    tracks.forEach((t, i) => m.set(t, i + 1));
    return m;
  }, [tracks]);

  const virt = useVirtualizer({
    count: sorted.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_H,
    overscan: 8,
  });

  const onContext = useCallback((x: number, y: number, t: Track) => setMenu({ x, y, track: t }), []);

  if (ref) lastRef.current = ref;
  const shownRef = ref ?? lastRef.current; // kept while the label fades out
  const showMatch = ref !== null;
  const headCls = `${s.grid} ${showMatch ? s.withMatch : ''} ${genreMode ? s.genreMode : ''} ${s.head}`;
  const sortCell = (key: SortKey, label: string, extra?: string) => (
    <button
      key={key}
      className={`${s.hbtn} ${sortKey === key ? s.active : ''} ${extra ?? ''}`}
      onClick={() => setSort(key)}
    >
      <span className={s.lblFull}>{label}</span>
      <span className={s.lblShort}>{SHORT[key] ?? label}</span>
      {sortKey === key && key !== 'index' ? ' ↓' : ''}
    </button>
  );

  return (
    <section className={s.table}>
      <div className={s.refStrip}>
        <div className={`${s.refInfo} ${ref ? s.refShown : ''}`} aria-hidden={!ref}>
          {shownRef && (
            <>
              {shownRef.albumArt ? (
                <img className={s.refArt} src={shownRef.albumArt} alt="" />
              ) : (
                <span className={s.refArt} />
              )}
              <span className={s.refText}>
                Reference <b>{shownRef.title}</b> · {shownRef.artists.join(', ')}
              </span>
            </>
          )}
        </div>
        <div className={s.search}>
          <input
            className={s.searchInput}
            type="text"
            value={searchQuery}
            placeholder="Search tracks"
            aria-label="Search tracks"
            spellCheck={false}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                e.preventDefault();
                setSearch('');
              }
            }}
          />
          {searchQuery && (
            <button type="button" className={s.searchClear} aria-label="Clear search" onClick={() => setSearch('')}>
              ×
            </button>
          )}
        </div>
        <span className={s.hint}>
          <span className={s.hintMouse}>Right-click any track for options</span>
          <span className={s.hintTouch}>Long-press any track for options</span>
        </span>
      </div>
      <div className={headCls} role="row">
        {sortCell('index', '#')}
        <span />
        <span className={s.hlabel}>Title</span>
        {genreMode ? <span className={s.hlabel}>Genres</span> : COLS.map((c) => sortCell(c.key, c.label))}
        {showMatch && sortCell('match', 'Match')}
      </div>
      <div ref={scrollRef} className={s.body}>
        <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
          {virt.getVirtualItems().map((v) => {
            const t = sorted[v.index];
            return (
              <div key={v.index} className={s.pos} style={{ height: ROW_H, transform: `translateY(${v.start}px)` }}>
                <Row
                  track={t}
                  top={0}
                  num={indexOf.get(t) ?? v.index + 1}
                  pass={ids.has(t.id)}
                  excluded={excluded.has(t.id)}
                  isRef={ref?.id === t.id}
                  sim={sims.get(t.id)}
                  showMatch={showMatch}
                  genreMode={genreMode}
                  keep={keepSet}
                  drop={dropSet}
                  onContext={onContext}
                />
              </div>
            );
          })}
        </div>
      </div>
      <div className={s.foot}>
        {sorted.length} tracks · {count} match
      </div>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          title={menu.track.title}
          trackId={menu.track.id}
          track={menu.track}
          excluded={excluded.has(menu.track.id)}
          onClose={() => setMenu(null)}
          onReference={() => setReference(menu.track.id)}
          onToggle={() => toggleExcluded(menu.track.id)}
        />
      )}
    </section>
  );
}
