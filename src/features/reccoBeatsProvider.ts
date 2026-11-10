import type { AudioFeatures } from '../domain/types';
import type { FeatureProvider } from './provider';

// ReccoBeats serves CORS for any origin, so no proxy is needed.
const BASE = 'https://api.reccobeats.com/v1';
const MAX_ATTEMPTS = 4;

interface ReccoItem {
  href?: string;
  tempo?: number;
  key?: number;
  mode?: number;
  energy?: number;
  danceability?: number;
  valence?: number;
  acousticness?: number;
  loudness?: number;
  instrumentalness?: number;
}

export class FeatureHttpError extends Error {
  status: number;
  constructor(status: number) {
    super(`Audio feature request failed (${status})`);
    this.status = status;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const SPOTIFY_ID = /\/track\/([A-Za-z0-9]+)/;

async function fetchJson(url: string): Promise<{ content?: ReccoItem[] }> {
  let lastStatus = 0;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    let res: Response | null = null;
    try {
      res = await fetch(url, { headers: { Accept: 'application/json' } });
    } catch {
      /* network error: retry */
    }
    if (res?.ok) return res.json();
    lastStatus = res?.status ?? 0;
    if (res && res.status !== 429 && res.status < 500) throw new FeatureHttpError(res.status);
    const ra = Number(res?.headers.get('Retry-After'));
    const wait = ra > 0 ? ra * 1000 : 500 * 2 ** attempt;
    await sleep(Math.min(wait, 15000) + Math.random() * 250);
  }
  throw new FeatureHttpError(lastStatus);
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export const reccoBeatsProvider: FeatureProvider = {
  batchSize: 40, // API rejects >40 ids with 400
  async fetchBatch(ids) {
    const out = new Map<string, AudioFeatures>();
    if (!ids.length) return out;
    const wanted = new Set(ids);
    const body = await fetchJson(`${BASE}/audio-features?ids=${ids.join(',')}`);
    // Results are unordered and may omit tracks; map back via the Spotify id in href.
    for (const f of body.content ?? []) {
      const id = f.href?.match(SPOTIFY_ID)?.[1];
      if (!id || !wanted.has(id)) continue;
      if (
        !num(f.tempo) || !num(f.mode) || !num(f.energy) || !num(f.danceability) ||
        !num(f.valence) || !num(f.acousticness) || !num(f.loudness) || !num(f.instrumentalness)
      ) {
        continue;
      }
      out.set(id, {
        tempo: f.tempo,
        key: num(f.key) ? f.key : -1,
        mode: f.mode,
        energy: f.energy,
        danceability: f.danceability,
        valence: f.valence,
        acousticness: f.acousticness,
        loudness: f.loudness,
        instrumentalness: f.instrumentalness,
        source: 'catalogue',
      });
    }
    return out;
  },
};
