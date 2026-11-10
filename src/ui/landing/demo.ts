// Made-up 60-song playlist for the landing page's live fader fragment. Deterministic, no I/O.

export const DEMO_SIZE = 60;

export interface DemoFader {
  label: string;
  unit: string;
  /** Normalised 0-1 to the number shown in the range label. */
  show: (v: number) => number;
  /** Range centre and half-width at rest. */
  c: number;
  w: number;
}

export const DEMO_FADERS: DemoFader[] = [
  { label: 'TEMPO', unit: 'BPM', show: (v) => Math.round(60 + v * 120), c: 0.42, w: 0.3 },
  { label: 'KEY', unit: 'Camelot', show: (v) => Math.min(12, Math.max(1, Math.round(v * 12))), c: 0.55, w: 0.38 },
  { label: 'ENERGY', unit: 'of 100', show: (v) => Math.round(v * 100), c: 0.5, w: 0.3 },
  { label: 'DANCE', unit: 'of 100', show: (v) => Math.round(v * 100), c: 0.56, w: 0.4 },
  { label: 'MOOD', unit: 'dark → bright', show: (v) => Math.round(v * 100), c: 0.5, w: 0.36 },
  { label: 'ACOUSTIC', unit: 'of 100', show: (v) => Math.round(v * 100), c: 0.46, w: 0.36 },
  { label: 'LOUDNESS', unit: 'dB', show: (v) => Math.round(-20 + v * 20), c: 0.55, w: 0.36 },
  { label: 'INSTRUMENTAL', unit: 'of 100', show: (v) => Math.round(v * 100), c: 0.34, w: 0.42 },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo = 0.02, hi = 0.98) => Math.min(hi, Math.max(lo, v));

/** songs[i][channel] in 0-1, channel order as DEMO_FADERS. Loosely correlated so it reads like a real playlist. */
export const DEMO_SONGS: number[][] = (() => {
  const r = mulberry32(0x70a1);
  const out: number[][] = [];
  for (let i = 0; i < DEMO_SIZE; i++) {
    const energy = clamp(0.18 + 0.7 * (r() * 0.6 + r() * 0.4));
    const tempo = clamp(0.12 + 0.55 * r() + 0.25 * energy);
    const key = Math.ceil(r() * 12) / 12;
    const dance = clamp(0.25 + 0.45 * r() + 0.25 * energy);
    const mood = clamp(0.1 + 0.8 * r());
    const acoustic = clamp(1 - energy + (r() - 0.5) * 0.5);
    const loud = clamp(0.35 + 0.5 * energy + (r() - 0.5) * 0.2);
    const instr = clamp(r() ** 3 * 0.9);
    out.push([tempo, key, energy, dance, mood, acoustic, loud, instr]);
  }
  return out;
})();

/** Range [lo, hi] for every fader at time t (seconds). */
export function rangesAt(t: number): [number, number][] {
  return DEMO_FADERS.map((f, i) => {
    const base = (h: number) => Math.min(0.9, Math.max(0.1, h));
    const lo = base(f.c - f.w) + drift(t, i * 2);
    const hi = base(f.c + f.w) + drift(t, i * 2 + 1);
    return [lo, Math.max(hi, lo + MIN_GAP)];
  });
}

const MIN_GAP = 0.14;
/** 16 slow, mutually incommensurate periods (seconds), roughly 9 to 23. */
const PERIODS = [9.3, 22.7, 11.9, 17.3, 13.7, 20.9, 10.3, 15.9, 19.3, 12.7, 21.7, 9.9, 16.7, 14.3, 18.1, 23.0];

/**
 * Smooth offset for handle k: two slow sines, total travel about 16% of the fader height. Continuous
 * in t, so there are no direction snaps and the speed stays under ~7px/s at peak (a few on average).
 */
function drift(t: number, k: number): number {
  const w = 2 * Math.PI * t;
  const p1 = PERIODS[k % PERIODS.length];
  const p2 = PERIODS[(k * 5 + 3) % PERIODS.length] * 1.13;
  return 0.05 * Math.sin(w / p1 + k * 1.9) + 0.03 * Math.sin(w / p2 + k * 0.7 + 2);
}

export function countPassing(ranges: [number, number][]): number {
  let n = 0;
  for (const s of DEMO_SONGS) {
    let ok = true;
    for (let c = 0; c < ranges.length && ok; c++) ok = s[c] >= ranges[c][0] && s[c] <= ranges[c][1];
    if (ok) n++;
  }
  return n;
}

/** Fader range label, e.g. "96–128" or "−17 to −4". */
export function demoLabel(f: DemoFader, lo: number, hi: number): string {
  const a = f.show(lo);
  const b = f.show(hi);
  const m = (n: number) => (n < 0 ? '−' + Math.abs(n) : String(n));
  return a < 0 || b < 0 ? `${m(a)} to ${m(b)}` : `${a}–${b}`;
}
