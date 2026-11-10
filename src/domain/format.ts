import { DEFAULT_SCALE, type Scale } from './core';
import type { Channel, Track } from './types';

export const MINUS = '−';

export const CHANNEL_LABELS: Record<Channel, string> = {
  tempo: 'TEMPO',
  key: 'KEY',
  energy: 'ENERGY',
  dance: 'DANCE',
  mood: 'MOOD',
  acoustic: 'ACOUSTIC',
  loudness: 'LOUDNESS',
  instrumental: 'INSTRUMENTAL',
};

export const UNIT_LABELS: Record<Channel, string> = {
  tempo: 'BPM',
  key: 'Camelot',
  energy: 'of 100',
  dance: 'of 100',
  mood: 'dark → bright',
  acoustic: 'of 100',
  loudness: 'dB',
  instrumental: 'of 100',
};

export const unitLabel = (c: Channel): string => UNIT_LABELS[c];

/** Signed integer with a true minus sign. */
export function fmtInt(n: number): string {
  const r = Math.round(n);
  if (r === 0) return '0';
  return r < 0 ? MINUS + Math.abs(r) : String(r);
}

/** Normalised 0-1 to display number for the channel (key: Camelot 1-12). */
export function denormalize(c: Channel, v: number, scale: Scale = DEFAULT_SCALE): number {
  switch (c) {
    case 'tempo':
      return Math.round(scale.tempo.lo + v * (scale.tempo.hi - scale.tempo.lo));
    case 'key':
      return Math.min(12, Math.max(1, Math.round(v * 12)));
    case 'loudness':
      return Math.round(scale.loudness.lo + v * (scale.loudness.hi - scale.loudness.lo));
    default:
      return Math.round(v * 100);
  }
}

export function displayValue(t: Track, c: Channel): string {
  if (!t.features || !t.norm) return '—';
  switch (c) {
    case 'tempo':
      return String(Math.round(t.features.tempo));
    case 'key':
      return t.camelot ? `${t.camelot.n}${t.camelot.letter}` : '—';
    case 'loudness':
      return fmtInt(t.features.loudness);
    default:
      return String(Math.round(t.norm[c] * 100));
  }
}

/** Fader range label: "96–128", "3–9", or "−17 to −4" when negative. */
export function rangeLabel(c: Channel, lo: number, hi: number, scale: Scale = DEFAULT_SCALE): string {
  const a = denormalize(c, lo, scale);
  const b = denormalize(c, hi, scale);
  if (a < 0 || b < 0) return `${fmtInt(a)} to ${fmtInt(b)}`;
  return `${a}–${b}`;
}
