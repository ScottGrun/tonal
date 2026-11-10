import { similarity } from './core';
import type { SortKey, Track } from './types';

/** Similarity of every track to the reference, keyed by id. Compute once per reference change. */
export function similarityMap(tracks: Track[], reference: Track | null): Map<string, number> {
  const m = new Map<string, number>();
  if (!reference) return m;
  for (const t of tracks) m.set(t.id, t.id === reference.id ? 100 : similarity(reference, t));
  return m;
}

/** Stable sort; featureless tracks last. `sims` may be supplied to avoid recomputation for 'match'. */
export function sortTracks(
  tracks: Track[],
  sortKey: SortKey,
  reference: Track | null,
  sims?: Map<string, number>,
): Track[] {
  if (sortKey === 'index') return tracks;
  let value: (t: Track) => number;
  if (sortKey === 'match') {
    if (!reference) return tracks;
    const m = sims ?? similarityMap(tracks, reference);
    value = (t) => m.get(t.id) ?? 0;
  } else {
    value = (t) => t.norm![sortKey];
  }
  const keyed = tracks.map((t, i) => ({ t, i, v: t.norm ? value(t) : 0, has: !!t.norm }));
  keyed.sort((x, y) => (x.has !== y.has ? (x.has ? -1 : 1) : y.v - x.v || x.i - y.i));
  return keyed.map((k) => k.t);
}

/**
 * Stable O(n) partition of an already-sorted list: passing tracks first, then failing tracks
 * with features, then featureless tracks. Returns the input when it is already in that order.
 */
export function partitionByPassing(sorted: Track[], passing: Set<string>): Track[] {
  const pass: Track[] = [];
  const fail: Track[] = [];
  const bare: Track[] = [];
  for (const t of sorted) (passing.has(t.id) ? pass : t.norm ? fail : bare).push(t);
  return pass.concat(fail, bare);
}
