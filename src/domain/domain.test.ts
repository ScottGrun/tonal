import { describe, expect, it } from 'vitest';
import {
  attachFeatures, DEFAULT_SCALE, denormalize, scaleFor, camelotDistance, extents, normalize, passes, rangesFromSimilar, partitionByPassing, similarity, toCamelot,
  sortTracks, rangeLabel, displayValue, mostSimilar, reasonChips, tempoBucket, keyName, summarySentence,
} from './index';
import type { AudioFeatures, RawTrack, Track } from './types';

const F: AudioFeatures = {
  tempo: 120, key: 9, mode: 0, energy: 0.8, danceability: 0.7, valence: 0.4,
  acousticness: 0.1, loudness: -8, instrumentalness: 0.2,
};
const raw = (id: string): RawTrack => ({ id, uri: 'u:' + id, title: id, artists: ['a'], artistIds: ['a1'], albumArt: null, durationMs: 1000, isrc: null });
const mk = (id: string, f: Partial<AudioFeatures> | null): Track =>
  attachFeatures([raw(id)], new Map(f ? [[id, { ...F, ...f }]] : []))[0];

describe('normalize', () => {
  it('follows the table', () => {
    const n = normalize(F);
    expect(n.tempo).toBeCloseTo(0.5);
    expect(n.key).toBeCloseTo(8 / 12);
    expect(n.loudness).toBeCloseTo(0.6);
    expect(n.energy).toBe(0.8);
  });
  it('clamps', () => {
    const n = normalize({ ...F, tempo: 300, loudness: -40 });
    expect(n.tempo).toBe(1);
    expect(n.loudness).toBe(0);
  });
});

describe('scale', () => {
  it('keeps defaults when the playlist fits', () => {
    expect(scaleFor([F, { ...F, tempo: 70, loudness: -15 }])).toEqual(DEFAULT_SCALE);
    expect(scaleFor([])).toEqual(DEFAULT_SCALE);
  });
  it('widens outward to tidy steps', () => {
    const s = scaleFor([{ ...F, tempo: 203.4, loudness: 1.2 }, { ...F, tempo: 52, loudness: -31.5 }]);
    expect(s.tempo).toEqual({ lo: 50, hi: 205 });
    expect(s.loudness).toEqual({ lo: -32, hi: 2 });
  });
  it('does not clamp a 200 BPM track at the default 180', () => {
    expect(normalize({ ...F, tempo: 200 }).tempo).toBe(1);
    const s = scaleFor([{ ...F, tempo: 200 }]);
    expect(normalize({ ...F, tempo: 200 }, s).tempo).toBe(1);
    expect(normalize({ ...F, tempo: 180 }, s).tempo).toBeLessThan(1);
    expect(normalize({ ...F, tempo: 180 }).tempo).toBe(normalize({ ...F, tempo: 200 }).tempo);
  });
  it('round-trips through denormalize with a widened scale', () => {
    const s = scaleFor([{ ...F, tempo: 200, loudness: -30 }]);
    const n = normalize({ ...F, tempo: 190, loudness: -25 }, s);
    expect(denormalize('tempo', n.tempo, s)).toBe(190);
    expect(denormalize('loudness', n.loudness, s)).toBe(-25);
  });
  it('labels a widened tempo range', () => {
    const s = scaleFor([{ ...F, tempo: 200 }]); // 60..200
    expect(rangeLabel('tempo', 0, 1, s)).toBe('60–200');
    expect(rangeLabel('tempo', 0.5, 1, s)).toBe('130–200');
  });
});

describe('camelot', () => {
  it('maps keys', () => {
    expect(toCamelot(9, 0)).toEqual({ n: 8, letter: 'A' });
    expect(toCamelot(0, 1)).toEqual({ n: 8, letter: 'B' });
    expect(toCamelot(4, 0)).toEqual({ n: 9, letter: 'A' });
    expect(toCamelot(-1, 1)).toBeNull();
  });
  it('distance wraps and adds letter penalty', () => {
    expect(camelotDistance({ n: 1, letter: 'A' }, { n: 12, letter: 'A' })).toBe(1);
    expect(camelotDistance({ n: 8, letter: 'A' }, { n: 8, letter: 'B' })).toBe(0.5);
    expect(camelotDistance({ n: 1, letter: 'A' }, { n: 7, letter: 'B' })).toBe(6.5);
  });
});

describe('similarity', () => {
  const a = mk('a', {});
  it('identical is 100, symmetric', () => {
    expect(similarity(a, mk('b', {}))).toBe(100);
    const b = mk('b', { energy: 0.3, tempo: 100 });
    expect(similarity(a, b)).toBe(similarity(b, a));
  });
  it('monotonic', () => {
    expect(similarity(a, mk('c', { energy: 0.7 }))).toBeGreaterThan(similarity(a, mk('d', { energy: 0.3 })));
  });
  it('no features is 0', () => expect(similarity(a, mk('e', null))).toBe(0));
});

describe('extents / passes', () => {
  const ts = [mk('a', { energy: 0.2 }), mk('b', { energy: 0.9 }), mk('c', null)];
  it('extents ignore featureless; default 0..1', () => {
    expect(extents(ts).energy).toEqual({ lo: 0.2, hi: 0.9 });
    expect(extents([ts[2]]).energy).toEqual({ lo: 0, hi: 1 });
  });
  it('passes with epsilon, exclusion, no features', () => {
    const r = extents(ts);
    expect(passes(ts[0], r, new Set())).toBe(true);
    expect(passes(ts[0], { ...r, energy: { lo: 0.2 + 0.004, hi: 1 } }, new Set())).toBe(true);
    expect(passes(ts[0], { ...r, energy: { lo: 0.2 + 0.006, hi: 1 } }, new Set())).toBe(false);
    expect(passes(ts[0], r, new Set(['a']))).toBe(false);
    expect(passes(ts[2], r, new Set())).toBe(false);
  });
});

describe('sortTracks', () => {
  const ts = [mk('n', null), mk('a', { energy: 0.2 }), mk('b', { energy: 0.9 }), mk('c', { energy: 0.9 })];
  it('index keeps order', () => expect(sortTracks(ts, 'index', null)).toBe(ts));
  it('channel desc, stable, featureless last', () =>
    expect(sortTracks(ts, 'energy', null).map((t) => t.id)).toEqual(['b', 'c', 'a', 'n']));
  it('match', () => {
    const near = mk('near', { energy: 0.79 });
    const far = mk('far', { energy: 0.1 });
    const out = sortTracks([far, mk('n', null), near], 'match', mk('ref', {}));
    expect(out.map((t) => t.id)).toEqual(['near', 'far', 'n']);
  });
});

describe('formatting and profile', () => {
  it('range labels', () => {
    expect(rangeLabel('loudness', 0.15, 0.8)).toBe('−17 to −4');
    expect(rangeLabel('tempo', 0.3, 0.6)).toBe('96–132');
    expect(rangeLabel('key', 0.25, 0.75)).toBe('3–9');
  });
  it('display values', () => {
    const t = mk('a', { loudness: -5.4 });
    expect(displayValue(t, 'loudness')).toBe('−5');
    expect(displayValue(t, 'key')).toBe('8A');
    expect(displayValue(t, 'energy')).toBe('80');
  });
  it('profile helpers', () => {
    const t = mk('a', {});
    expect(tempoBucket(120)).toBe('Upbeat');
    expect(keyName(t)).toBe('A minor');
    expect(summarySentence(t)).toContain('Upbeat, intense and bittersweet.');
    expect(mostSimilar(t, [t, mk('b', {}), mk('c', null)], 5).map((s) => s.track.id)).toEqual(['b']);
    expect(reasonChips(t, mk('b', {}))).toEqual(['Same key', 'Same tempo', 'Similar energy']);
  });
});

describe('partitionByPassing', () => {
  const ts = [mk('n', null), mk('a', { energy: 0.2 }), mk('b', { energy: 0.9 }), mk('c', { energy: 0.5 }), mk('d', { energy: 0.6 })];
  it('passing first, then failing, featureless last, stable', () => {
    expect(partitionByPassing(ts, new Set(['c', 'a'])).map((t) => t.id)).toEqual(['a', 'c', 'b', 'd', 'n']);
  });
  it('empty passing set keeps order but moves featureless last', () => {
    expect(partitionByPassing(ts, new Set()).map((t) => t.id)).toEqual(['a', 'b', 'c', 'd', 'n']);
  });
});

describe('rangesFromSimilar', () => {
  const ref = mk('ref', { energy: 0.5 });
  const near = [0.52, 0.48, 0.55, 0.45, 0.5, 0.51, 0.49].map((e, i) => mk('n' + i, { energy: e }));
  const far = mk('far', { energy: 0.0, tempo: 60, loudness: -20, danceability: 0, valence: 0, acousticness: 1, instrumentalness: 1 });
  it('spans reference and close matches only', () => {
    const r = rangesFromSimilar(ref, [ref, ...near, far]);
    expect(r.energy.lo).toBeCloseTo(0.45);
    expect(r.energy.hi).toBeCloseTo(0.55);
  });
  it('falls back to the 7 most similar when few are close', () => {
    const r = rangesFromSimilar(ref, [ref, far, mk('mid', { energy: 0.3 })]);
    expect(r.energy.lo).toBe(0);
    expect(r.energy.hi).toBeCloseTo(0.5);
  });
  it('unknown key is skipped; none known falls back to extents', () => {
    const nk = (id: string) => mk(id, { key: -1, energy: 0.5 });
    const all = [nk('r'), nk('x')];
    expect(rangesFromSimilar(all[0], all).key).toEqual(extents(all).key);
  });
});
