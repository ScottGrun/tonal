import { getMany, setMany } from 'idb-keyval';

const key = (id: string) => `tonal:genre:v1:${id}`;
const DAY = 24 * 60 * 60 * 1000;
export const GENRE_TTL_MS = 30 * DAY;
export const GENRE_EMPTY_TTL_MS = 7 * DAY;

interface Entry {
  genres: string[];
  at: number;
}

/** Never throws; failures degrade to an empty cache. Expired entries are omitted. */
export async function readGenreCache(ids: string[], now = Date.now()): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  try {
    const vals = await getMany<Entry | undefined>(ids.map(key));
    vals.forEach((v, i) => {
      if (!v || !Array.isArray(v.genres) || typeof v.at !== 'number') return;
      const ttl = v.genres.length ? GENRE_TTL_MS : GENRE_EMPTY_TTL_MS;
      if (now - v.at < ttl) out.set(ids[i], v.genres);
    });
  } catch {
    /* no cache */
  }
  return out;
}

export async function writeGenreCache(entries: Map<string, string[]>, now = Date.now()): Promise<void> {
  try {
    await setMany([...entries].map(([id, genres]) => [key(id), { genres, at: now } as Entry] as [string, Entry]));
  } catch {
    /* ignore */
  }
}
