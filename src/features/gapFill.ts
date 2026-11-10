// Gap-fill: for a track the catalogue does not know, find a Deezer 30s preview and have
// ReccoBeats analyse the audio. Deezer's API goes through our /api/deezer proxy (no CORS);
// the preview MP3 (CDN sends ACAO *) and the ReccoBeats analysis endpoint (CORS ok) are
// called directly from the browser.
import type { AudioFeatures, RawTrack } from '../domain/types';
import {
  buildSearchQuery, isPreviewUrl, mapAnalysis, parseRetryAfterMs, pickMatch, type DeezerTrack,
} from './gapFillCore';

const ANALYSIS_URL = 'https://api.reccobeats.com/v1/analysis/audio-features';
const MAX_ATTEMPTS = 4;
const MAX_CLIP_BYTES = 3_000_000; // real previews are ~0.5 MB; the API rejects ~10 MB with 413
/** Observed limit is roughly 15 requests per ~20 s, then a ~9 s lockout; stay just under it. */
const ANALYSIS_SPACING_MS = 1500;
const MAX_WAIT_MS = 20_000;

export const GAP_FILL_CONCURRENCY = 3;

export type GapResult =
  | { kind: 'ok'; features: AudioFeatures }
  | { kind: 'miss'; reason: string } // definitive: cache it
  | { kind: 'transient' }; // network/429/5xx/abort: do not cache

class Transient extends Error {}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(signal!.reason);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

// Shared pacing for the analysis endpoint across all workers.
let nextSlot = 0;
let analysisPausedUntil = 0;
async function takeAnalysisSlot(signal?: AbortSignal) {
  const at = Math.max(Date.now(), nextSlot, analysisPausedUntil);
  nextSlot = at + ANALYSIS_SPACING_MS;
  while (Date.now() < at || Date.now() < analysisPausedUntil) {
    await sleep(Math.max(50, Math.max(at, analysisPausedUntil) - Date.now()), signal);
  }
}

/** fetch with retry on network errors, 429 and 5xx. Returns any other status as-is. */
async function request(make: () => Promise<Response>, signal: AbortSignal | undefined, paced: boolean): Promise<Response> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    signal?.throwIfAborted();
    if (paced) await takeAnalysisSlot(signal);
    let res: Response | null = null;
    try {
      res = await make();
    } catch (e) {
      if (signal?.aborted || isAbort(e)) throw e;
    }
    if (res && res.status !== 429 && res.status < 500) return res;
    let wait = 500 * 2 ** attempt;
    if (res?.status === 429) {
      const body = await res.text().catch(() => '');
      wait = parseRetryAfterMs(body, res.headers.get('Retry-After')) ?? 9000;
      if (paced) analysisPausedUntil = Math.max(analysisPausedUntil, Date.now() + Math.min(wait, MAX_WAIT_MS));
    }
    await sleep(Math.min(wait, MAX_WAIT_MS) + Math.random() * 300, signal);
  }
  throw new Transient();
}

/** GET a Deezer API path via the proxy. Resolves null when Deezer has nothing (or rejects the query). */
async function deezerGet(path: string, signal?: AbortSignal): Promise<unknown | null> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const res = await request(() => fetch(path, { signal }), signal, false);
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as { error?: { code?: number } } | null;
    if (!json) return null;
    if (!json.error) return json;
    if (json.error.code === 800) return null; // no data
    if (json.error.code === 4) {
      // Quota (50 requests / 5 s): back off and retry.
      await sleep(2500 * (attempt + 1), signal);
      continue;
    }
    return null;
  }
  throw new Transient();
}

async function resolvePreview(track: RawTrack, signal?: AbortSignal): Promise<string | null> {
  if (track.isrc && /^[A-Z0-9]{12}$/.test(track.isrc)) {
    const t = (await deezerGet(`/api/deezer/isrc/${track.isrc}`, signal)) as DeezerTrack | null;
    if (t?.preview && isPreviewUrl(t.preview)) return t.preview;
  }
  const q = buildSearchQuery(track);
  if (!q) return null;
  const res = (await deezerGet(`/api/deezer/search?q=${encodeURIComponent(q)}&limit=10`, signal)) as
    | { data?: DeezerTrack[] }
    | null;
  const hit = pickMatch(track, res?.data ?? []);
  return hit?.preview && isPreviewUrl(hit.preview) ? hit.preview : null;
}

/** Resolve one track. Never throws; one track's failure cannot affect another. */
export async function gapFillTrack(track: RawTrack, signal?: AbortSignal): Promise<GapResult> {
  try {
    const preview = await resolvePreview(track, signal);
    if (!preview) return { kind: 'miss', reason: 'no Deezer preview' };

    const clipRes = await request(() => fetch(preview, { signal }), signal, false);
    if (!clipRes.ok) return { kind: 'transient' }; // expired/forbidden URL: try again later
    const clip = await clipRes.blob();
    if (clip.size === 0 || clip.size > MAX_CLIP_BYTES) return { kind: 'miss', reason: 'bad clip size' };

    const res = await request(
      () => {
        const form = new FormData();
        form.append('audioFile', new Blob([clip], { type: 'audio/mpeg' }), 'preview.mp3');
        return fetch(ANALYSIS_URL, { method: 'POST', body: form, signal });
      },
      signal,
      true,
    );
    if (!res.ok) return { kind: 'miss', reason: `analysis rejected (${res.status})` };
    const features = mapAnalysis(await res.json().catch(() => null));
    return features ? { kind: 'ok', features } : { kind: 'miss', reason: 'analysis incomplete' };
  } catch {
    return { kind: 'transient' };
  }
}
