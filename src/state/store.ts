import { create } from 'zustand';
import { logout } from '../spotify/auth';
import { createPlaylist, getAllPlaylists, getAllPlaylistTracks, getMe } from '../spotify/api';
import { getFeatures } from '../features';
import { getGenres } from '../genres';
import { usePlayer } from '../player/store';
import {
  attachFeatures, attachGenres, DEFAULT_SCALE, EMPTY_GENRE_FILTER, extents, genreIndex, partitionByPassing, passes, passesGenre, filterBySearch, rangesFromSimilar, scaleFor, similarityMap, sortTracks,
} from '../domain';
import type { Channel, GenreFilter, GenreMode, GenreStat, LoadProgress, PlaylistSummary, Range, Ranges, Scale, SortKey, Track } from '../domain';


const LAST_KEY = 'tonal.lastPlaylistId';
export const getLastPlaylistId = (): string | null => {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
};
const setLastPlaylistId = (id: string | null) => {
  try {
    if (id) localStorage.setItem(LAST_KEY, id);
    else localStorage.removeItem(LAST_KEY);
  } catch {
    /* ignore */
  }
};

type Status = 'idle' | 'loading' | 'ready' | 'error';

export type FilterTab = 'sound' | 'genre' | 'viz';

export interface TonalState {
  user: { id: string; displayName: string } | null;
  playlists: PlaylistSummary[];
  playlistsStatus: Status;
  activePlaylistId: string | null;
  tracks: Track[];
  /** Tempo/loudness scale for this playlist (defaults widened to fit). */
  scale: Scale;
  loadStatus: Status;
  loadProgress: LoadProgress | null;
  /** Unique album covers seen so far during the current load (capped); cleared when the load ends. */
  loadArt: string[];
  error: string | null;
  ranges: Ranges | null;
  playlistExtents: Ranges | null;
  referenceTrackId: string | null;
  sortKey: SortKey;
  excluded: Set<string>;
  /** Genre filter (keep/drop lists of lowercase genre names). Combined with the sound faders. */
  genreFilter: GenreFilter;
  newPlaylistName: string;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  savedPlaylistUrl: string | null;
  /** saveSignature() of what was last saved; the banner offers Save again when the current one differs. */
  savedSignature: string | null;

  /** Loads user and playlists; resolves to the last-opened playlist id if it still exists, else null. */
  init: () => Promise<string | null>;
  openPlaylist: (id: string) => Promise<void>;
  /** Back to the playlist grid: cancels any load and drops the loaded playlist. */
  closePlaylist: () => void;
  /** Stop analysing tracks missing sound data and continue with what has been gathered. */
  skipGapFill: () => void;
  setRange: (channel: Channel, range: Range) => void;
  resetRanges: () => void;
  setReference: (trackId: string | null) => void;
  setSort: (key: SortKey) => void;
  /** View filter on the table only; never affects faders or what gets saved. */
  searchQuery: string;
  setSearch: (q: string) => void;
  filterTab: FilterTab;
  setFilterTab: (tab: FilterTab) => void;
  /** Refine: each tab filters only the tracks the other tab kept; the rest are hidden. */
  refine: boolean;
  setRefine: (v: boolean) => void;
  toggleExcluded: (trackId: string) => void;
  /** Adds to keep unless already in keep or drop. */
  addGenre: (name: string) => void;
  removeGenre: (name: string) => void;
  moveGenre: (name: string, to: 'keep' | 'drop') => void;
  setGenreMode: (mode: GenreMode) => void;
  clearGenres: () => void;
  setNewPlaylistName: (name: string) => void;
  save: () => Promise<void>;
  signOut: () => void;
}

function readRefine(): boolean {
  try {
    return localStorage.getItem('tonal:refine') === '1';
  } catch {
    return false;
  }
}

const initial = {
  user: null,
  playlists: [],
  playlistsStatus: 'idle' as Status,
  activePlaylistId: null,
  tracks: [] as Track[],
  scale: DEFAULT_SCALE,
  loadStatus: 'idle' as Status,
  loadProgress: null,
  loadArt: [] as string[],
  error: null,
  ranges: null,
  playlistExtents: null,
  referenceTrackId: null,
  sortKey: 'index' as SortKey,
  searchQuery: '',
  filterTab: 'sound' as FilterTab,
  refine: readRefine(),
  excluded: new Set<string>(),
  genreFilter: EMPTY_GENRE_FILTER,
  newPlaylistName: '',
  saveStatus: 'idle' as const,
  savedPlaylistUrl: null,
  savedSignature: null,
};

const LOAD_ART_CAP = 1500; // enough unique covers for a full-screen wall of small tiles; strings only, cheap
let loadToken = 0;
/** Content key of a genre recipe, so "changed since the faders were last fitted" ignores no-op edits. */
const genreKey = (f: GenreFilter) => `${f.mode}|${[...f.keep].sort().join(',')}|${[...f.drop].sort().join(',')}`;
const NO_GENRE_KEY = genreKey(EMPTY_GENRE_FILTER);
/** Recipe the fader ranges were last fitted to (see setFilterTab). */
let fittedGenreKey = NO_GENRE_KEY;
let gapAbort: AbortController | null = null;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Identifies what a save would produce: name plus the ordered tracks. */
export const saveSignature = (name: string, tracks: { uri: string }[]) =>
  `${name.trim()}\n${tracks.map((t) => t.uri).join(',')}`;

export const useStore = create<TonalState>()((set, get) => ({
  ...initial,

  async init() {
    set({ playlistsStatus: 'loading', error: null });
    try {
      const [user, playlists] = await Promise.all([getMe(), getAllPlaylists()]);
      set({ user, playlists, playlistsStatus: 'ready' });
      return null; // the URL decides which playlist (if any) to open
    } catch (e) {
      set({ playlistsStatus: 'error', error: msg(e) });
      return null;
    }
  },

  async openPlaylist(id) {
    const token = ++loadToken;
    fittedGenreKey = NO_GENRE_KEY;
    gapAbort?.abort();
    const source = get().playlists.find((p) => p.id === id);
    set({
      activePlaylistId: id,
      tracks: [],
      scale: DEFAULT_SCALE,
      loadStatus: 'loading',
      loadProgress: { phase: 'tracks', done: 0, total: source?.trackCount ?? 0 },
      loadArt: [],
      error: null,
      ranges: null,
      playlistExtents: null,
      referenceTrackId: null,
      excluded: new Set(),
      genreFilter: EMPTY_GENRE_FILTER,
      sortKey: 'index',
      searchQuery: '',
      filterTab: 'sound',
      newPlaylistName: source ? `${source.name} (tuned)` : '',
      saveStatus: 'idle',
      savedPlaylistUrl: null,
      savedSignature: null,
});
    try {
      const raw = await getAllPlaylistTracks(
        id,
        (done, total) => {
          if (token === loadToken) set({ loadProgress: { phase: 'tracks', done, total } });
        },
        (page) => {
          if (token !== loadToken) return;
          const cur = get().loadArt;
          if (cur.length >= LOAD_ART_CAP) return;
          const seen = new Set(cur);
          const add: string[] = [];
          for (const t of page) {
            if (t.albumArt && !seen.has(t.albumArt)) {
              seen.add(t.albumArt);
              add.push(t.albumArt);
              if (cur.length + add.length >= LOAD_ART_CAP) break;
            }
          }
          if (add.length) set({ loadArt: [...cur, ...add] });
        },
      );
      if (token !== loadToken) return;
      // Genres first: a handful of batched calls, so they are never stuck behind the slow analysis phase.
      set({ loadProgress: { phase: 'genres', done: 0, total: 0 } });
      const genres = await getGenres(raw, {
        onProgress: (p) => {
          if (token === loadToken) set({ loadProgress: p });
        },
      });
      if (token !== loadToken) return;
      set({ loadProgress: { phase: 'features', done: 0, total: raw.length } });
      gapAbort = new AbortController();
      const feats = await getFeatures(raw, {
        signal: gapAbort.signal,
        onProgress: (p) => {
          if (token === loadToken) set({ loadProgress: p });
        },
      });
      if (token !== loadToken) return;
      const scale = scaleFor(feats.values());
      const tracks = attachGenres(attachFeatures(raw, feats, scale), raw, genres);
      const ext = extents(tracks);
      setLastPlaylistId(id);
      set({
        tracks,
        scale,
        playlistExtents: ext,
        ranges: ext,
        loadStatus: 'ready',
        loadProgress: null,
        loadArt: [],
      });
    } catch (e) {
      if (token !== loadToken) return;
      set({ loadStatus: 'error', loadProgress: null, loadArt: [], error: msg(e) });
    }
  },

  skipGapFill() {
    gapAbort?.abort();
  },

  setRange(channel, range) {
    const { ranges } = get();
    if (!ranges) return;
    const lo = Math.max(0, Math.min(1, range.lo));
    const hi = Math.max(0, Math.min(1, range.hi));
    set({ ranges: { ...ranges, [channel]: { lo: Math.min(lo, hi), hi: Math.max(lo, hi) } } });
  },

  setSearch(searchQuery) {
    set({ searchQuery });
  },

  setRefine(refine) {
    try {
      localStorage.setItem('tonal:refine', refine ? '1' : '0');
    } catch {
      /* ignore */
    }
    set({ refine });
  },

  setFilterTab(filterTab) {
    const s = get();
    // Back to SOUND after the genre recipe changed: fit the faders to the songs the recipe leaves,
    // so the caps start at their min/max. Unchanged recipe: keep whatever the user dialled in.
    if (filterTab === 'sound' && s.filterTab !== 'sound' && s.playlistExtents) {
      const key = genreKey(s.genreFilter);
      if (key !== fittedGenreKey) {
        const left = s.tracks.filter((t) => t.norm && !s.excluded.has(t.id) && passesGenre(t, s.genreFilter));
        if (left.length) {
          fittedGenreKey = key;
          const fit = extents(left);
          const ranges = { ...s.playlistExtents };
          // A channel with no usable values among the remaining songs keeps the playlist's full range.
          for (const c of Object.keys(fit) as Channel[]) {
            if (Number.isFinite(fit[c].lo) && Number.isFinite(fit[c].hi)) ranges[c] = fit[c];
          }
          set({ filterTab, ranges });
          return;
        }
      }
    }
    set({ filterTab });
  },

  resetRanges() {
    fittedGenreKey = NO_GENRE_KEY;
    const { playlistExtents } = get();
    set((s) => ({
      ...(playlistExtents ? { ranges: playlistExtents } : {}),
      referenceTrackId: null,
      genreFilter: EMPTY_GENRE_FILTER,
      sortKey: s.sortKey === 'match' ? 'index' : s.sortKey,
    }));
  },

  setReference(trackId) {
    if (trackId === null) {
      set((s) => ({ referenceTrackId: null, sortKey: s.sortKey === 'match' ? 'index' : s.sortKey }));
      return;
    }
    const t = get().tracks.find((x) => x.id === trackId);
    if (!t) return;
    set(t.norm ? { referenceTrackId: trackId, ranges: rangesFromSimilar(t, get().tracks), sortKey: 'match' } : { referenceTrackId: trackId, sortKey: 'match' });
  },

  setSort(key) {
    if (key === 'match' && !get().referenceTrackId) return;
    set({ sortKey: key });
  },

  toggleExcluded(trackId) {
    const next = new Set(get().excluded);
    if (!next.delete(trackId)) next.add(trackId);
    set({ excluded: next });
  },

  addGenre(name) {
    const f = get().genreFilter;
    if (f.keep.includes(name) || f.drop.includes(name)) return;
    set({ genreFilter: { ...f, keep: [...f.keep, name] } });
  },

  removeGenre(name) {
    const f = get().genreFilter;
    set({ genreFilter: { ...f, keep: f.keep.filter((g) => g !== name), drop: f.drop.filter((g) => g !== name) } });
  },

  moveGenre(name, to) {
    const f = get().genreFilter;
    if (!f.keep.includes(name) && !f.drop.includes(name)) return;
    const keep = f.keep.filter((g) => g !== name);
    const drop = f.drop.filter((g) => g !== name);
    (to === 'keep' ? keep : drop).push(name);
    set({ genreFilter: { ...f, keep, drop } });
  },

  setGenreMode(mode) {
    set({ genreFilter: { ...get().genreFilter, mode } });
  },

  clearGenres() {
    set({ genreFilter: EMPTY_GENRE_FILTER });
  },

  setNewPlaylistName(name) {
    set({ newPlaylistName: name });
  },

  async save() {
    const s = get();
    if (!s.ranges || s.saveStatus === 'saving') return;
    const token = loadToken;
    set({ saveStatus: 'saving', error: null });
    try {
      const matching = getMatching(s.tracks, s.sortKey, s.referenceTrackId, s.ranges, s.excluded, s.genreFilter);
      const name = s.newPlaylistName.trim() || 'TONAL playlist';
      const res = await createPlaylist(name, matching.map((t) => t.uri));
      if (token !== loadToken) return;
      set({ saveStatus: 'saved', savedPlaylistUrl: res.url, savedSignature: saveSignature(s.newPlaylistName, matching) });
    } catch (e) {
      if (token !== loadToken) return;
      set({ saveStatus: 'error', error: msg(e) });
    }
  },

  closePlaylist() {
    loadToken++;
    gapAbort?.abort();
    set({ activePlaylistId: null, loadStatus: 'idle', loadProgress: null, loadArt: [], tracks: [], ranges: null, playlistExtents: null, error: null });
  },

  signOut() {
    loadToken++;
    usePlayer.getState().shutdown();
    logout();
    setLastPlaylistId(null);
    set({ ...initial, excluded: new Set() });
  },
}));

// ---- Derived data: identity-memoised so unrelated state changes return the same reference ----

function memo<A extends unknown[], R>(fn: (...a: A) => R): (...a: A) => R {
  let last: A | null = null;
  let out: R;
  return (...a: A) => {
    if (last && last.length === a.length && last.every((v, i) => v === a[i])) return out;
    last = a;
    out = fn(...a);
    return out;
  };
}

const findRef = (tracks: Track[], id: string | null) => (id ? (tracks.find((t) => t.id === id) ?? null) : null);

const getSims = memo((tracks: Track[], refId: string | null): Map<string, number> =>
  similarityMap(tracks, findRef(tracks, refId)));

const getBaseSorted = memo((tracks: Track[], sortKey: SortKey, refId: string | null): Track[] =>
  sortTracks(tracks, sortKey, findRef(tracks, refId), getSims(tracks, refId)));

export interface PassingInfo {
  ids: Set<string>;
  count: number;
  durationMs: number;
}

const getPassing = memo((tracks: Track[], ranges: Ranges | null, excluded: Set<string>, genre: GenreFilter): PassingInfo => {
  const ids = new Set<string>();
  let durationMs = 0;
  if (ranges) {
    for (const t of tracks) {
      if (passes(t, ranges, excluded) && passesGenre(t, genre)) {
        ids.add(t.id);
        durationMs += t.durationMs;
      }
    }
  }
  return { ids, count: ids.size, durationMs };
});

/** Sorted by the current key, then passing tracks first, failing next, featureless last. O(n) per range change. */
const getSorted = memo((tracks: Track[], sortKey: SortKey, refId: string | null, passing: PassingInfo): Track[] =>
  partitionByPassing(getBaseSorted(tracks, sortKey, refId), passing.ids));

const getMatching = (
  tracks: Track[], sortKey: SortKey, refId: string | null, ranges: Ranges | null, excluded: Set<string>, genre: GenreFilter,
): Track[] => {
  const passing = getPassing(tracks, ranges, excluded, genre);
  return getSorted(tracks, sortKey, refId, passing).slice(0, passing.count);
};

const getFiltered = memo((tracks: Track[], q: string): Track[] => filterBySearch(tracks, q));

const getMatchingMemo = memo(getMatching);

/** Reference track object, or null. */
export const useReferenceTrack = (): Track | null =>
  useStore((s) => findRef(s.tracks, s.referenceTrackId));

/** Similarity (0-100) per track id against the reference; empty Map when no reference. */
export const useSimilarityMap = (): Map<string, number> =>
  getSims(useStore((s) => s.tracks), useStore((s) => s.referenceTrackId));

/** All tracks: passing first, then the rest, each group in current sort order. */
export const useSortedTracks = (): Track[] =>
  getSorted(
    useStore((s) => s.tracks), useStore((s) => s.sortKey), useStore((s) => s.referenceTrackId),
    usePassing(),
  );

/** Passing ids, count and total duration (ms). Recomputes only when tracks/ranges/excluded change. */
export const usePassing = (): PassingInfo =>
  getPassing(useStore((s) => s.tracks), useStore((s) => s.ranges), useStore((s) => s.excluded), useStore((s) => s.genreFilter));

/** Passing tracks in current sorted order (for the banner collage and save). */
export const useMatchingTracks = (): Track[] =>
  getMatchingMemo(
    useStore((s) => s.tracks), useStore((s) => s.sortKey), useStore((s) => s.referenceTrackId),
    useStore((s) => s.ranges), useStore((s) => s.excluded), useStore((s) => s.genreFilter),
  );

/**
 * Refine mode: the inactive tab's filter is the "base"; tracks failing it are out of scope.
 * Returns the in-scope tracks (the input array itself when refine is off). Only the inputs the
 * active base depends on are passed through, so unrelated edits keep the same reference.
 */
const getScope = memo((tracks: Track[], refine: boolean, tab: FilterTab, ranges: Ranges | null, genre: GenreFilter): Track[] => {
  if (!refine) return tracks;
  if (tab !== 'genre') return tracks.filter((t) => passesGenre(t, genre));
  return ranges ? tracks.filter((t) => passes(t, ranges, NO_EXCLUDED)) : tracks;
});
const NO_EXCLUDED = new Set<string>();
const scopeArgs = (s: TonalState) =>
  [s.tracks, s.refine, s.filterTab, s.refine && s.filterTab === 'genre' ? s.ranges : null, s.refine && s.filterTab !== 'genre' ? s.genreFilter : EMPTY_GENRE_FILTER] as const;

/** Tracks the active tab's filter operates on: all tracks, or (refine) those kept by the other tab. */
export const useScopeTracks = (): Track[] => {
  const tracks = useStore((s) => s.tracks);
  const refine = useStore((s) => s.refine);
  const tab = useStore((s) => s.filterTab);
  const ranges = useStore((s) => (s.refine && s.filterTab === 'genre' ? s.ranges : null));
  const genre = useStore((s) => (s.refine && s.filterTab !== 'genre' ? s.genreFilter : EMPTY_GENRE_FILTER));
  return getScope(tracks, refine, tab, ranges, genre);
};

const getScoped = memo((sorted: Track[], all: Track[], scope: Track[]): Track[] => {
  if (scope === all) return sorted;
  const ids = new Set(scope.map((t) => t.id));
  return sorted.filter((t) => ids.has(t.id));
});

/** Rows as shown in the table (sorted, search-filtered). Non-hook form for the player queue. */
export const getVisibleTracks = (): Track[] => {
  const s = useStore.getState();
  const sorted = getSorted(s.tracks, s.sortKey, s.referenceTrackId, getPassing(s.tracks, s.ranges, s.excluded, s.genreFilter));
  return getFiltered(getScoped(sorted, s.tracks, getScope(...scopeArgs(s))), s.searchQuery);
};

/** Sorted tracks with the search filter applied (table rows). */
export const useVisibleTracks = (): Track[] => {
  const sorted = useSortedTracks();
  const all = useStore((s) => s.tracks);
  const scope = useScopeTracks();
  return getFiltered(getScoped(sorted, all, scope), useStore((s) => s.searchQuery));
};

const getGenreIndex = memo((tracks: Track[]): GenreStat[] => genreIndex(tracks));

/** Every genre present in the playlist with its family and track count (count desc). */
export const useGenreIndex = (): GenreStat[] => getGenreIndex(useScopeTracks());

const getGenreMatchCount = memo((tracks: Track[], f: GenreFilter): number => {
  let n = 0;
  for (const t of tracks) if (t.features && passesGenre(t, f)) n++;
  return n;
});

/** Tracks (with sound data) passing the genre filter alone, ignoring faders and exclusions. */
export const useGenreMatchCount = (): number =>
  getGenreMatchCount(useScopeTracks(), useStore((s) => s.genreFilter));
