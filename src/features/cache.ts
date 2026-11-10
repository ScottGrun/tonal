import { getMany, set, setMany } from 'idb-keyval';
import type { AudioFeatures } from '../domain/types';

const key = (id: string) => `tonal:af:v2:${id}`;

/** Never throws; failures degrade to an empty cache. */
export async function readCache(ids: string[]): Promise<Map<string, AudioFeatures>> {
  const out = new Map<string, AudioFeatures>();
  try {
    const vals = await getMany<AudioFeatures | undefined>(ids.map(key));
    vals.forEach((v, i) => {
      if (v) out.set(ids[i], v);
    });
  } catch {
    /* no cache */
  }
  return out;
}

const missKey = (id: string) => `tonal:gapmiss:v1:${id}`;
export const MISS_RETRY_MS = 7 * 24 * 60 * 60 * 1000;

/** Ids whose gap-fill definitively failed less than MISS_RETRY_MS ago. */
export async function readRecentMisses(ids: string[], now = Date.now()): Promise<Set<string>> {
  const out = new Set<string>();
  try {
    const vals = await getMany<number | undefined>(ids.map(missKey));
    vals.forEach((at, i) => {
      if (typeof at === 'number' && now - at < MISS_RETRY_MS) out.add(ids[i]);
    });
  } catch {
    /* no cache */
  }
  return out;
}

export async function writeMiss(id: string, now = Date.now()): Promise<void> {
  try {
    await set(missKey(id), now);
  } catch {
    /* ignore */
  }
}

export async function writeCache(entries: Map<string, AudioFeatures>): Promise<void> {
  try {
    await setMany([...entries].map(([id, f]) => [key(id), f] as [string, AudioFeatures]));
  } catch {
    /* ignore */
  }
}
