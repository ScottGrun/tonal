import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { GENRE_FAMILIES, type GenreStat } from '../domain';
import { useGenreIndex, usePassing, useStore } from '../state/store';
import s from './GenrePanel.module.css';

const ROW_H = 40;
const ALL = '';
type Sort = 'count' | 'az';

const fmt = (n: number) => n.toLocaleString('en-US');

/* ---------- Family column ---------- */

const FamilyRow = memo(function FamilyRow({
  name, label, count, picked, on, onPick,
}: {
  name: string; label: string; count: number; picked: boolean; on: boolean; onPick: (name: string) => void;
}) {
  return (
    <button type="button" className={s.fam} data-on={on || undefined} aria-pressed={on} onClick={() => onPick(name)}>
      <span className={s.famName}>{label}</span>
      {picked && <span className={s.dot} aria-label="has selected genres" role="img" />}
      <span className={s.famCount}>{count}</span>
    </button>
  );
});

/* ---------- Genre list ---------- */

const GenreRow = memo(function GenreRow({
  name, count, inRecipe, top,
}: {
  name: string; count: number; inRecipe: boolean; top: number;
}) {
  const addGenre = useStore((st) => st.addGenre);
  const removeGenre = useStore((st) => st.removeGenre);
  return (
    <button
      type="button"
      className={s.row}
      data-in={inRecipe || undefined}
      aria-pressed={inRecipe}
      aria-label={`Filter by ${name}`}
      style={{ transform: `translateY(${top}px)` }}
      onClick={() => (inRecipe ? removeGenre(name) : addGenre(name))}
    >
      <span className={s.rowName} title={name}>{name}</span>
      <span className={s.rowCount}>{fmt(count)}</span>
      <span className={s.add} data-on={inRecipe || undefined} aria-hidden="true">
        {inRecipe ? '✓' : '+'}
      </span>
    </button>
  );
});

function GenreList({ items, picked }: { items: GenreStat[]; picked: Set<string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const virt = useVirtualizer({
    count: items.length,
    getScrollElement: () => ref.current,
    estimateSize: () => ROW_H,
    overscan: 8,
  });
  // New result set: start from the top.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [items]);

  return (
    <div className={s.list} ref={ref}>
      {items.length === 0 ? (
        <div className={s.none}>No genres in this playlist match.</div>
      ) : (
        <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
          {virt.getVirtualItems().map((v) => {
            const g = items[v.index];
            return <GenreRow key={g.name} name={g.name} count={g.count} inRecipe={picked.has(g.name)} top={v.start} />;
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Recipe ---------- */

const RecipeItem = memo(function RecipeItem({
  name, count, kind,
}: {
  name: string; count: number; kind: 'keep' | 'drop';
}) {
  const moveGenre = useStore((st) => st.moveGenre);
  const removeGenre = useStore((st) => st.removeGenre);
  const to = kind === 'keep' ? 'drop' : 'keep';
  return (
    <div className={s.item} data-kind={kind}>
      <span className={s.itemName} title={name}>{name}</span>
      <span className={s.itemCount}>{count} trk</span>
      <button type="button" className={s.move} data-kind={kind} aria-label={`${name} is ${kind === 'keep' ? 'kept' : 'dropped'}. Activate to ${to} it instead.`} title={kind === 'keep' ? 'Click to drop instead' : 'Click to keep instead'} onClick={() => moveGenre(name, to)}>
        {kind === 'keep' ? 'KEPT' : 'DROPPED'}
      </button>
      <button type="button" className={s.remove} aria-label={`Remove ${name}`} onClick={() => removeGenre(name)}>
        ×
      </button>
    </div>
  );
});

function Recipe({ counts }: { counts: Map<string, number> }) {
  const filter = useStore((st) => st.genreFilter);
  const setGenreMode = useStore((st) => st.setGenreMode);
  const clearGenres = useStore((st) => st.clearGenres);
  const matches = usePassing().count;
  const any = filter.mode === 'any';

  return (
    <div className={s.recipe}>
      <div className={s.bins}>
        <div className={s.bin}>
          <div className={s.binHead}>
            <span className={s.amber}>KEEP</span>
            <span className={s.dim}>tracks tagged with</span>
            <button
              type="button"
              className={s.pill}
              aria-label={`Match ${any ? 'any' : 'all'} of the kept genres. Activate to switch to ${any ? 'all' : 'any'}.`}
              onClick={() => setGenreMode(any ? 'all' : 'any')}
            >
              {any ? 'ANY' : 'ALL'} ▾
            </button>
            <span className={s.dim}>of</span>
          </div>
          {filter.keep.map((g) => (
            <RecipeItem key={g} name={g} count={counts.get(g) ?? 0} kind="keep" />
          ))}
          {filter.keep.length === 0 && <div className={s.empty} data-kind="keep">any genre · add from the list</div>}
        </div>
        <div className={s.bin}>
          <div className={s.binHead}>
            <span className={s.red}>DROP</span>
            <span className={s.dim}>tracks tagged with any of</span>
          </div>
          {filter.drop.map((g) => (
            <RecipeItem key={g} name={g} count={counts.get(g) ?? 0} kind="drop" />
          ))}
          {filter.drop.length === 0 && <div className={s.empty} data-kind="drop">nothing dropped · click KEPT on a genre</div>}
        </div>
      </div>
      <div className={s.foot}>
        <span className={s.amber} style={{ fontSize: 12 }} aria-live="polite">{fmt(matches)} TRACKS MATCH</span>
        <button type="button" className={s.clear} onClick={clearGenres}>CLEAR</button>
      </div>
    </div>
  );
}

/* ---------- Panel ---------- */

export default function GenrePanel() {
  const index = useGenreIndex();
  const filter = useStore((st) => st.genreFilter);
  const [fam, setFam] = useState(ALL);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('count');

  const counts = useMemo(() => new Map(index.map((g) => [g.name, g.count])), [index]);
  const families = useMemo(() => {
    const n = new Map<string, number>();
    for (const g of index) n.set(g.family, (n.get(g.family) ?? 0) + 1);
    const ordered: string[] = (GENRE_FAMILIES as readonly string[]).filter((f) => n.has(f));
    for (const f of n.keys()) if (!ordered.includes(f)) ordered.push(f);
    // Array.sort is stable, so ties keep GENRE_FAMILIES order.
    return ordered.map((name) => ({ name, count: n.get(name)! })).sort((a, b) => b.count - a.count);
  }, [index]);
  const picked = useMemo(() => new Set([...filter.keep, ...filter.drop]), [filter.keep, filter.drop]);
  const pickedFams = useMemo(() => {
    const out = new Set<string>();
    const fams = new Map(index.map((g) => [g.name, g.family]));
    for (const g of picked) {
      const f = fams.get(g);
      if (f) out.add(f);
    }
    return out;
  }, [index, picked]);

  const query = q.trim().toLowerCase();
  const items = useMemo(() => {
    let r = index.filter((g) => (query ? g.name.includes(query) : fam === ALL || g.family === fam));
    if (sort === 'az') r = [...r].sort((a, b) => a.name.localeCompare(b.name));
    return r;
  }, [index, query, fam, sort]);

  const pickFam = useMemo(
    () => (name: string) => {
      setFam(name);
      setQ('');
    },
    [],
  );

  if (index.length === 0) {
    return (
      <div className={s.root}>
        <div className={s.noData}>No genre data for this playlist.</div>
      </div>
    );
  }

  const famLabel = fam === ALL ? 'ALL GENRES' : fam.toUpperCase();
  return (
    <div className={`${s.root} ${s.grid}`}>
      <div className={s.famBox}>
        <div className={s.famHead}>FAMILY</div>
        <div className={s.famScroll}>
          <FamilyRow
            name={ALL}
            label="All"
            count={index.length}
            picked={picked.size > 0}
            on={!query && fam === ALL}
            onPick={pickFam}
          />
          {families.map((f) => (
            <FamilyRow
              key={f.name}
              name={f.name}
              label={f.name}
              count={f.count}
              picked={pickedFams.has(f.name)}
              on={!query && fam === f.name}
              onPick={pickFam}
            />
          ))}
        </div>
      </div>

      <div className={s.mid}>
        <div className={s.searchRow}>
          <label className={s.search}>
            <span className={s.glass} aria-hidden="true">⌕</span>
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search genres, e.g. punk"
              aria-label="Search genres"
            />
          </label>
          <div className={s.sorts}>
            {([['count', 'MOST TRACKS'], ['az', 'A–Z']] as const).map(([k, l]) => (
              <button
                key={k}
                type="button"
                className={s.sort}
                data-on={sort === k || undefined}
                aria-pressed={sort === k}
                onClick={() => setSort(k)}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <span className={s.listHead}>{query ? `RESULTS FOR “${q.trim().toUpperCase()}”` : famLabel}</span>
        <GenreList items={items} picked={picked} />
      </div>

      <Recipe counts={counts} />
    </div>
  );
}
