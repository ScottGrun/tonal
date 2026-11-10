// Pure helpers for gap-fill: title/artist matching and response mapping. No I/O.
import type { AudioFeatures, RawTrack } from '../domain/types';

export interface DeezerTrack {
  title?: string;
  title_short?: string;
  duration?: number; // seconds
  preview?: string;
  artist?: { name?: string };
}

export const DURATION_TOLERANCE_S = 5;

const strip = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ');

const squash = (s: string) =>
  s
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Decorations that do not change the recording identity.
const NOISE = /\b(feat|ft|featuring|with|remaster(?:ed)?|mono|stereo|deluxe|bonus|anniversary)\b/;

/** Lowercase, drop accents, drop feat./remaster decorations, drop punctuation. */
export function normalizeTitle(title: string): string {
  let t = strip(title);
  t = t.replace(/[([][^)\]]*[)\]]/g, (g) => (NOISE.test(g) ? ' ' : g));
  t = t.replace(/\s[-–—]\s(.*)$/, (m, rest: string) => (NOISE.test(rest) ? ' ' : m));
  t = t.replace(/\s(?:feat|ft)\.?\s.*$/, ' ');
  return squash(t);
}

export function normalizeArtist(name: string): string {
  return squash(strip(name)).replace(/^the /, '');
}

export function primaryArtist(t: Pick<RawTrack, 'artists'>): string {
  return t.artists[0] ?? '';
}

/** Conservative check: same normalised title, candidate artist is one of ours, duration close. */
export function isMatch(track: RawTrack, c: DeezerTrack): boolean {
  if (!c.preview || !c.title) return false;
  const want = normalizeTitle(track.title);
  if (!want) return false;
  const titles = [c.title, c.title_short].filter((x): x is string => !!x).map(normalizeTitle);
  if (!titles.includes(want)) return false;
  const artist = c.artist?.name ? normalizeArtist(c.artist.name) : '';
  if (!artist || !track.artists.some((a) => normalizeArtist(a) === artist)) return false;
  if (track.durationMs > 0 && typeof c.duration === 'number' && c.duration > 0) {
    if (Math.abs(c.duration - track.durationMs / 1000) > DURATION_TOLERANCE_S) return false;
  }
  return true;
}

export function pickMatch(track: RawTrack, candidates: DeezerTrack[]): DeezerTrack | null {
  return candidates.find((c) => isMatch(track, c)) ?? null;
}

/** Plain-text query; Deezer's structured artist:"" track:"" syntax currently returns nothing. */
export function buildSearchQuery(track: RawTrack): string {
  return `${primaryArtist(track)} ${normalizeTitle(track.title)}`.trim().slice(0, 150);
}

/** Only accept preview URLs on Deezer's CDN. */
export function isPreviewUrl(u: string): boolean {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && /(^|\.)dzcdn\.net$/.test(url.hostname);
  } catch {
    return false;
  }
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const unit = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Map the ReccoBeats analysis response. It returns no key/mode, so those are unknown
 * (key -1, mode 0). Scales match the catalogue (0-1 fields, dB loudness, BPM tempo).
 */
export function mapAnalysis(body: unknown): AudioFeatures | null {
  if (!body || typeof body !== 'object') return null;
  const f = body as Record<string, unknown>;
  const { tempo, energy, danceability, valence, acousticness, loudness, instrumentalness } = f;
  if (
    !num(tempo) || !num(energy) || !num(danceability) || !num(valence) ||
    !num(acousticness) || !num(loudness) || !num(instrumentalness) || tempo <= 0
  ) {
    return null;
  }
  return {
    tempo,
    key: num(f.key) && f.key >= 0 && f.key <= 11 ? f.key : -1,
    mode: num(f.mode) && (f.mode === 0 || f.mode === 1) ? f.mode : 0,
    energy: unit(energy),
    danceability: unit(danceability),
    valence: unit(valence),
    acousticness: unit(acousticness),
    loudness,
    instrumentalness: unit(instrumentalness),
    source: 'analysis',
  };
}

/** ReccoBeats 429 bodies say "retry after 9 seconds". Returns ms or null. */
export function parseRetryAfterMs(body: string, header: string | null): number | null {
  const h = Number(header);
  if (h > 0) return h * 1000;
  const m = /retry after (\d+)/i.exec(body);
  return m ? Number(m[1]) * 1000 : null;
}
