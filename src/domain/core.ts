import { CHANNELS } from './types';
import type { AudioFeatures, Camelot, Channel, RawTrack, Ranges, Track } from './types';

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const FILTER_EPSILON = 0.005;

// Camelot number by pitch class (0 = C) for major keys. Minor uses the relative major's number.
const MAJOR_N = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1];

export function toCamelot(key: number, mode: number): Camelot | null {
  if (!Number.isInteger(key) || key < 0 || key > 11) return null;
  if (mode === 1) return { n: MAJOR_N[key], letter: 'B' };
  return { n: MAJOR_N[(key + 3) % 12], letter: 'A' };
}

/** Circular step difference on the wheel (0-6) plus 0.5 when the letter differs. */
export function camelotDistance(a: Camelot, b: Camelot): number {
  const d = Math.abs(a.n - b.n);
  return Math.min(d, 12 - d) + (a.letter !== b.letter ? 0.5 : 0);
}

export interface ScaleBounds {
  lo: number;
  hi: number;
}
/** Real-value bounds that map to normalised 0..1 for the two non-unit channels. */
export interface Scale {
  tempo: ScaleBounds;
  loudness: ScaleBounds;
}

export const DEFAULT_SCALE: Scale = {
  tempo: { lo: 60, hi: 180 },
  loudness: { lo: -20, hi: 0 },
};

const TEMPO_STEP = 5;
const LOUDNESS_STEP = 1;

function widen(def: ScaleBounds, values: number[], step: number): ScaleBounds {
  let lo = def.lo;
  let hi = def.hi;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return {
    lo: lo < def.lo ? Math.floor(lo / step) * step : def.lo,
    hi: hi > def.hi ? Math.ceil(hi / step) * step : def.hi,
  };
}

/** Defaults widened (outward, to tidy 5 BPM / 1 dB steps) to fit the playlist's features. */
export function scaleFor(features: Iterable<AudioFeatures>): Scale {
  const list = [...features];
  return {
    tempo: widen(DEFAULT_SCALE.tempo, list.map((f) => f.tempo), TEMPO_STEP),
    loudness: widen(DEFAULT_SCALE.loudness, list.map((f) => f.loudness), LOUDNESS_STEP),
  };
}

const toUnit = (v: number, b: ScaleBounds) => clamp01((v - b.lo) / (b.hi - b.lo));

/** Unknown key normalises to 0 for the key channel; extents/passes ignore the key channel for such tracks. */
export function normalize(f: AudioFeatures, scale: Scale = DEFAULT_SCALE): Record<Channel, number> {
  const c = toCamelot(f.key, f.mode);
  return {
    tempo: toUnit(f.tempo, scale.tempo),
    key: c ? clamp01(c.n / 12) : 0,
    energy: clamp01(f.energy),
    dance: clamp01(f.danceability),
    mood: clamp01(f.valence),
    acoustic: clamp01(f.acousticness),
    loudness: toUnit(f.loudness, scale.loudness),
    instrumental: clamp01(f.instrumentalness),
  };
}

export function attachFeatures(
  raw: RawTrack[],
  features: Map<string, AudioFeatures>,
  scale: Scale = DEFAULT_SCALE,
): Track[] {
  return raw.map((r) => {
    const f = features.get(r.id) ?? null;
    return f
      ? { ...r, features: f, norm: normalize(f, scale), camelot: toCamelot(f.key, f.mode), genres: [] }
      : { ...r, features: null, norm: null, camelot: null, genres: [] };
  });
}

/** 0-100 similarity per the spec formula. Tracks without features score 0. */
export function similarity(a: Track, b: Track): number {
  const s = a.features;
  const t = b.features;
  if (!s || !t) return 0;
  const kd = a.camelot && b.camelot ? camelotDistance(a.camelot, b.camelot) : 0;
  const k = Math.min(kd, 3) * 0.1;
  const d = Math.sqrt(
    0.8 * ((s.tempo - t.tempo) / 30) ** 2 +
      (s.energy - t.energy) ** 2 +
      (s.danceability - t.danceability) ** 2 +
      (s.valence - t.valence) ** 2 +
      (s.acousticness - t.acousticness) ** 2 +
      (s.instrumentalness - t.instrumentalness) ** 2 +
      ((s.loudness - t.loudness) / 20) ** 2 +
      k * k,
  );
  return Math.max(0, Math.round(100 * (1 - d)));
}

/** Playlist min/max per channel. Ignores featureless tracks (and unknown keys for the key channel). */
export function extents(tracks: Track[]): Ranges {
  const out = {} as Ranges;
  for (const c of CHANNELS) out[c] = { lo: Infinity, hi: -Infinity };
  for (const t of tracks) {
    if (!t.norm) continue;
    for (const c of CHANNELS) {
      if (c === 'key' && !t.camelot) continue;
      const v = t.norm[c];
      const r = out[c];
      if (v < r.lo) r.lo = v;
      if (v > r.hi) r.hi = v;
    }
  }
  for (const c of CHANNELS) if (out[c].lo > out[c].hi) out[c] = { lo: 0, hi: 1 };
  return out;
}

export function passes(t: Track, ranges: Ranges, excluded: Set<string>): boolean {
  if (!t.norm || excluded.has(t.id)) return false;
  for (const c of CHANNELS) {
    if (c === 'key' && !t.camelot) continue;
    const v = t.norm[c];
    const r = ranges[c];
    if (v < r.lo - FILTER_EPSILON || v > r.hi + FILTER_EPSILON) return false;
  }
  return true;
}
