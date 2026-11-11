import type { LoadProgress, RawTrack } from '../domain/types';
import { getArtistGenres } from '../spotify/api';
import { readGenreCache, writeGenreCache } from './cache';

export interface GetGenresOptions {
  onProgress?: (p: LoadProgress) => void;
  signal?: AbortSignal;
}

/** Genres per Spotify artist id. Never rejects: on failure returns what it has (tracks just get no genres). */
export async function getGenres(
  tracks: RawTrack[],
  opts: GetGenresOptions = {},
): Promise<Map<string, string[]>> {
  const { onProgress, signal } = opts;
  const ids = [...new Set(tracks.flatMap((t) => t.artistIds ?? []))];
  const result = new Map<string, string[]>();
  try {
    const cached = await readGenreCache(ids);
    for (const [id, g] of cached) result.set(id, g);
    const missing = ids.filter((id) => !cached.has(id));
    onProgress?.({ phase: 'genres', done: ids.length - missing.length, total: ids.length });
    if (!missing.length) return result;
    const base = ids.length - missing.length;
    const fetched = await getArtistGenres(
      missing,
      (done) => onProgress?.({ phase: 'genres', done: base + done, total: ids.length }),
      signal,
    );
    for (const [id, g] of fetched) result.set(id, g);
    await writeGenreCache(fetched);
  } catch (e) {
    console.warn('Genre lookup failed; continuing without genres', e);
  }
  return result;
}
