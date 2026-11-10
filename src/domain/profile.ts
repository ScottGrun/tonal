import { camelotDistance, clamp01, extents, similarity } from './core';
import { CHANNELS } from './types';
import type { Channel, Ranges, Track } from './types';

/** Number of tracks shown under "Sounds like this". */
export const SIMILAR_COUNT = 7;
/** Similarity (0-100) at or above which a track counts as a close match. */
export const CLOSE_MATCH = 75;

const bucket = (v: number, cuts: number[], words: string[]): string => {
  for (let i = 0; i < cuts.length; i++) if (v < cuts[i]) return words[i];
  return words[words.length - 1];
};

export const tempoBucket = (bpm: number) => bucket(bpm, [90, 115, 130], ['Slow', 'Mid-tempo', 'Upbeat', 'Fast']);
const energyWord = (v: number) => bucket(v, [0.35, 0.6, 0.8], ['Calm', 'Steady', 'Driving', 'Intense']);
const moodWord = (v: number) => bucket(v, [0.3, 0.5, 0.7], ['Dark', 'Bittersweet', 'Warm', 'Bright']);
const acousticWord = (v: number) => bucket(v, [0.2, 0.5], ['Electronic', 'Mixed', 'Acoustic']);
const instrWord = (v: number) => bucket(v, [0.2, 0.6], ['Vocal', 'Some vocals', 'Instrumental']);

const NOTES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

/** e.g. "A minor"; null when key unknown. */
export function keyName(t: Track): string | null {
  if (!t.features || t.features.key < 0 || t.features.key > 11) return null;
  return `${NOTES[t.features.key]} ${t.features.mode === 1 ? 'major' : 'minor'}`;
}

/** Plain-language summary, or null without features. */
export function summarySentence(t: Track): string | null {
  const f = t.features;
  if (!f) return null;
  const ac = acousticWord(f.acousticness);
  const ins = instrWord(f.instrumentalness);
  return (
    `${tempoBucket(f.tempo)}, ${energyWord(f.energy).toLowerCase()} and ${moodWord(f.valence).toLowerCase()}. ` +
    (ac === 'Electronic' ? 'Mostly electronic' : ac === 'Acoustic' ? 'Mostly acoustic' : 'Part electronic, part acoustic') +
    (ins === 'Vocal' ? ', with vocals up front.' : ins === 'Instrumental' ? ', mostly instrumental.' : ', with some vocals.')
  );
}

export interface SoundRow {
  channel: Channel;
  label: string;
  lowLabel: string;
  highLabel: string;
}

/** The six "How it sounds" rows, in display order. */
export const SOUND_ROWS: SoundRow[] = [
  { channel: 'energy', label: 'Energy', lowLabel: 'Calm', highLabel: 'Intense' },
  { channel: 'dance', label: 'Danceability', lowLabel: 'Loose', highLabel: 'Danceable' },
  { channel: 'mood', label: 'Mood', lowLabel: 'Dark', highLabel: 'Bright' },
  { channel: 'acoustic', label: 'Acousticness', lowLabel: 'Electronic', highLabel: 'Acoustic' },
  { channel: 'loudness', label: 'Loudness', lowLabel: 'Quiet', highLabel: 'Loud' },
  { channel: 'instrumental', label: 'Instrumental', lowLabel: 'Vocals', highLabel: 'Instrumental' },
];

export interface SimilarTrack {
  track: Track;
  sim: number;
}

export function mostSimilar(track: Track, tracks: Track[], n: number): SimilarTrack[] {
  const out: SimilarTrack[] = [];
  for (const t of tracks) {
    if (t.id === track.id || !t.features) continue;
    out.push({ track: t, sim: similarity(track, t) });
  }
  return out.sort((x, y) => y.sim - x.sim).slice(0, n);
}

/** Up to 3 short reasons two tracks sound alike. */
export function reasonChips(a: Track, b: Track): string[] {
  const f = a.features;
  const g = b.features;
  if (!f || !g) return [];
  const why: string[] = [];
  if (a.camelot && b.camelot) {
    const kd = camelotDistance(a.camelot, b.camelot);
    if (kd === 0) why.push('Same key');
    else if (kd <= 1) why.push('Harmonic key');
  }
  const db = Math.round(Math.abs(f.tempo - g.tempo));
  if (db === 0) why.push('Same tempo');
  else if (db <= 5) why.push(`±${db} BPM`);
  if (Math.abs(f.energy - g.energy) <= 0.08) why.push('Similar energy');
  if (Math.abs(f.valence - g.valence) <= 0.08) why.push('Same mood');
  if (Math.abs(f.acousticness - g.acousticness) <= 0.08) why.push('Same texture');
  return why.slice(0, 3);
}

/**
 * Filter ranges spanning the reference plus its close matches (similarity >= CLOSE_MATCH),
 * or its SIMILAR_COUNT most similar tracks when fewer than that many are close.
 * Unknown-key tracks do not contribute to the key range; with none known, key spans the playlist extents.
 */
export function rangesFromSimilar(ref: Track, tracks: Track[]): Ranges {
  const all = mostSimilar(ref, tracks, tracks.length);
  const close = all.filter((x) => x.sim >= CLOSE_MATCH);
  const picked = (close.length >= SIMILAR_COUNT ? close : all.slice(0, SIMILAR_COUNT)).map((x) => x.track);
  const set = [ref, ...picked];
  const out = {} as Ranges;
  const base = extents(tracks);
  for (const c of CHANNELS) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const t of set) {
      if (!t.norm || (c === 'key' && !t.camelot)) continue;
      const v = t.norm[c];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    out[c] = lo > hi ? base[c] : { lo: clamp01(lo), hi: clamp01(hi) };
  }
  return out;
}
