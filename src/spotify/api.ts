import type { PlaylistSummary, RawTrack } from '../domain/types';
import { getAccessToken, refreshAccessToken } from './auth';

const BASE = 'https://api.spotify.com/v1';

/** All endpoint paths live here. Playlist "items" paths are the current (non-deprecated) ones. */
export const ENDPOINTS = {
  me: '/me',
  myPlaylists: '/me/playlists',
  playlistItems: (id: string) => `/playlists/${encodeURIComponent(id)}/items`,
  createPlaylist: '/me/playlists',
  addItems: (id: string) => `/playlists/${encodeURIComponent(id)}/items`,
  audioFeatures: '/audio-features',
  artists: '/artists',
  artist: (id: string) => `/artists/${encodeURIComponent(id)}`,
  startPlayback: '/me/player/play',
} as const;

const PLAYLISTS_PAGE = 50;
const ITEMS_PAGE = 50; // docs list max 50 for playlist items
const CONCURRENCY = 4;
const MAX_429_ATTEMPTS = 4;

export class SpotifyApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'SpotifyApiError';
    this.status = status;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function request<T>(
  path: string,
  init: { method?: string; query?: Record<string, string | number>; body?: unknown } = {},
): Promise<T> {
  const url = new URL(path.startsWith('http') ? path : BASE + path);
  for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, String(v));

  let refreshed = false;
  let throttled = 0;
  let token = await getAccessToken();
  for (;;) {
    if (!token) throw new SpotifyApiError(401, 'Not signed in');
    const res = await fetch(url, {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    if (res.ok) {
      const text = await res.text();
      return (text ? JSON.parse(text) : undefined) as T;
    }
    if (res.status === 401 && !refreshed) {
      refreshed = true;
      token = await refreshAccessToken();
      continue;
    }
    if (res.status === 429 && throttled < MAX_429_ATTEMPTS) {
      throttled++;
      const secs = Number(res.headers.get('Retry-After'));
      await sleep((Number.isFinite(secs) && secs > 0 ? secs : 1) * 1000);
      continue;
    }
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j?.error?.message ?? msg;
    } catch {
      /* ignore */
    }
    throw new SpotifyApiError(res.status, `Spotify ${res.status}: ${msg}`);
  }
}

interface Page<T> {
  items: T[];
  total: number;
  next: string | null;
}

export async function getMe(): Promise<{ id: string; displayName: string }> {
  const m = await request<{ id: string; display_name: string | null }>(ENDPOINTS.me);
  return { id: m.id, displayName: m.display_name || m.id };
}

interface ApiImage {
  url: string;
  width: number | null;
  height: number | null;
}

/** Prefer an image between ~64 and 300px; otherwise the closest one. */
function pickImage(images: ApiImage[] | null | undefined): string | null {
  if (!images?.length) return null;
  const sized = images.filter((i) => i.width);
  if (!sized.length) return images[images.length - 1].url;
  const inRange = sized.filter((i) => i.width! >= 64 && i.width! <= 300);
  if (inRange.length) return inRange.sort((a, b) => b.width! - a.width!)[0].url;
  const big = sized.filter((i) => i.width! > 300).sort((a, b) => a.width! - b.width!);
  if (big.length) return big[0].url;
  return sized.sort((a, b) => b.width! - a.width!)[0].url;
}

export async function getAllPlaylists(): Promise<PlaylistSummary[]> {
  interface P {
    id: string;
    name: string;
    images: ApiImage[] | null;
    items?: { total: number };
    tracks?: { total: number };
  }
  const out: PlaylistSummary[] = [];
  let offset = 0;
  for (;;) {
    const page = await request<Page<P | null>>(ENDPOINTS.myPlaylists, {
      query: { limit: PLAYLISTS_PAGE, offset },
    });
    for (const p of page.items) {
      // Spotify occasionally lists the same playlist twice across pages; keep the first.
      if (!p || out.some((q) => q.id === p.id)) continue;
      out.push({
        id: p.id,
        name: p.name,
        imageUrl: pickImage(p.images),
        trackCount: p.items?.total ?? p.tracks?.total ?? 0,
      });
    }
    offset += PLAYLISTS_PAGE;
    if (!page.next || offset >= page.total) break;
  }
  return out;
}

interface ApiTrack {
  type?: string;
  id: string | null;
  uri: string;
  name: string;
  duration_ms: number;
  artists: { id?: string | null; name: string }[];
  album?: { images?: ApiImage[] };
  external_ids?: { isrc?: string };
}
interface ApiItem {
  is_local?: boolean;
  item?: ApiTrack | null;
  track?: ApiTrack | null;
}

const TRACK_FIELDS = 'type,id,uri,name,duration_ms,artists(id,name),album(images),external_ids(isrc)';
// Request both `item` (current) and `track` (deprecated) so either API shape works.
const ITEM_FIELDS = `items(is_local,item(${TRACK_FIELDS}),track(${TRACK_FIELDS})),total,next`;

function toRaw(it: ApiItem): RawTrack | null {
  const t = it.item ?? it.track;
  if (!t || it.is_local || !t.id || (t.type && t.type !== 'track')) return null;
  return {
    id: t.id,
    uri: t.uri,
    title: t.name,
    artists: (t.artists ?? []).map((a) => a.name),
    artistIds: (t.artists ?? []).flatMap((a) => (a.id ? [a.id] : [])),
    albumArt: pickImage(t.album?.images),
    durationMs: t.duration_ms,
    isrc: t.external_ids?.isrc?.toUpperCase() ?? null,
  };
}

export async function getAllPlaylistTracks(
  playlistId: string,
  onProgress?: (done: number, total: number) => void,
  /** Called with each page's tracks as soon as it arrives (may be out of order). */
  onPage?: (tracks: RawTrack[]) => void,
): Promise<RawTrack[]> {
  const fetchPage = (offset: number) =>
    request<Page<ApiItem | null>>(ENDPOINTS.playlistItems(playlistId), {
      query: { limit: ITEMS_PAGE, offset, fields: ITEM_FIELDS, additional_types: 'track' },
    });
  const emitPage = (p: Page<ApiItem | null>) => {
    if (!onPage) return;
    const r: RawTrack[] = [];
    for (const it of p.items) {
      const t = it ? toRaw(it) : null;
      if (t) r.push(t);
    }
    onPage(r);
  };

  const first = await fetchPage(0);
  const total = first.total;
  const pages: Page<ApiItem | null>[] = [first];
  let done = first.items.length;
  emitPage(first);
  onProgress?.(Math.min(done, total), total);

  const offsets: number[] = [];
  for (let o = ITEMS_PAGE; o < total; o += ITEMS_PAGE) offsets.push(o);
  let cursor = 0;
  const worker = async () => {
    while (cursor < offsets.length) {
      const idx = cursor++;
      const page = await fetchPage(offsets[idx]);
      pages[idx + 1] = page;
      done += page.items.length;
      emitPage(page);
      onProgress?.(Math.min(done, total), total);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, offsets.length) }, worker));

  const out: RawTrack[] = [];
  for (const p of pages) {
    for (const it of p.items) {
      const r = it ? toRaw(it) : null;
      if (r) out.push(r);
    }
  }
  return out;
}

export async function createPlaylist(
  name: string,
  uris: string[],
): Promise<{ id: string; url: string }> {
  const pl = await request<{ id: string; external_urls: { spotify: string } }>(
    ENDPOINTS.createPlaylist,
    { method: 'POST', body: { name, public: false } },
  );
  for (let i = 0; i < uris.length; i += 100) {
    await request(ENDPOINTS.addItems(pl.id), {
      method: 'POST',
      body: { uris: uris.slice(i, i + 100) },
    });
  }
  return { id: pl.id, url: pl.external_urls.spotify };
}

const ARTISTS_BATCH = 50;
const ARTIST_CONCURRENCY = 4;
/** Set once the batch endpoint is refused (dev-mode removal); per-artist calls are used for the session. */
let batchArtistsUnavailable = false;

/** Genres per artist id (lowercase). Artists absent from a response map to []. */
export async function getArtistGenres(
  ids: string[],
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Map<string, string[]>> {
  const unique = [...new Set(ids)];
  const out = new Map<string, string[]>();
  const total = unique.length;
  let done = 0;
  const tick = (n: number) => {
    done += n;
    onProgress?.(Math.min(done, total), total);
  };
  const clean = (g: string[] | null | undefined) => (g ?? []).map((x) => x.toLowerCase());

  const single = async (id: string) => {
    try {
      const a = await request<{ genres?: string[] }>(ENDPOINTS.artist(id));
      out.set(id, clean(a?.genres));
    } catch (e) {
      // A missing artist is just genre-less; anything else (auth, rate limit) should surface.
      if (e instanceof SpotifyApiError && e.status === 404) out.set(id, []);
      else throw e;
    }
    tick(1);
  };
  const singles = async (list: string[]) => {
    let cursor = 0;
    const worker = async () => {
      while (cursor < list.length && !signal?.aborted) await single(list[cursor++]);
    };
    await Promise.all(Array.from({ length: Math.min(ARTIST_CONCURRENCY, list.length) }, worker));
  };

  for (let i = 0; i < unique.length; i += ARTISTS_BATCH) {
    if (signal?.aborted) break;
    const chunk = unique.slice(i, i + ARTISTS_BATCH);
    if (!batchArtistsUnavailable) {
      try {
        const res = await request<{ artists: ({ id: string; genres?: string[] } | null)[] }>(
          ENDPOINTS.artists,
          { query: { ids: chunk.join(',') } },
        );
        for (const a of res?.artists ?? []) if (a) out.set(a.id, clean(a.genres));
        for (const id of chunk) if (!out.has(id)) out.set(id, []);
        tick(chunk.length);
        continue;
      } catch (e) {
        if (!(e instanceof SpotifyApiError && [403, 404, 410].includes(e.status))) throw e;
        batchArtistsUnavailable = true;
      }
    }
    await singles(chunk);
  }
  return out;
}

/** Whether a track is in the user's Liked Songs. */
export async function isTrackSaved(id: string): Promise<boolean> {
  const r = await request<boolean[]>('/me/tracks/contains', { query: { ids: id } });
  return Array.isArray(r) && r[0] === true;
}

/** Add to (or remove from) the user's Liked Songs. */
export async function setTrackSaved(id: string, saved: boolean): Promise<void> {
  await request<void>('/me/tracks', { method: saved ? 'PUT' : 'DELETE', query: { ids: id } });
}
