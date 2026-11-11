import { describe, expect, it } from 'vitest';
import { resolveUpstream } from '../../functions/_lib/deezerProxy';
import type { RawTrack } from '../domain/types';
import {
  isMatch, isPreviewUrl, mapAnalysis, normalizeArtist, normalizeTitle, parseRetryAfterMs, pickMatch,
} from './gapFillCore';

const track = (o: Partial<RawTrack> = {}): RawTrack => ({
  id: 'x', uri: 'u', title: 'Mr. Brightside', artists: ['The Killers'], artistIds: ['k1'], albumArt: null, durationMs: 222200, isrc: null, ...o,
});

describe('normalisation', () => {
  it('strips decorations', () => {
    expect(normalizeTitle('Blinding Lights (feat. X)')).toBe('blinding lights');
    expect(normalizeTitle('Heroes - 2017 Remaster')).toBe('heroes');
    expect(normalizeTitle('Café del Mar [Remastered]')).toBe('cafe del mar');
    expect(normalizeTitle('Song (Remix)')).toBe('song remix');
  });
  it('normalises artists', () => {
    expect(normalizeArtist('The Killers')).toBe('killers');
    expect(normalizeArtist('Beyoncé')).toBe('beyonce');
  });
});

describe('isMatch', () => {
  const cand = { title: 'Mr. Brightside', duration: 223, preview: 'https://cdnt-preview.dzcdn.net/a.mp3', artist: { name: 'The Killers' } };
  it('accepts a close match', () => expect(isMatch(track(), cand)).toBe(true));
  it('rejects different title', () => expect(isMatch(track(), { ...cand, title: 'Somebody Told Me' })).toBe(false));
  it('rejects different artist', () => expect(isMatch(track(), { ...cand, artist: { name: 'Cover Band' } })).toBe(false));
  it('rejects far duration', () => expect(isMatch(track(), { ...cand, duration: 300 })).toBe(false));
  it('rejects no preview', () => expect(isMatch(track(), { ...cand, preview: '' })).toBe(false));
  it('accepts featured artist on our side', () =>
    expect(isMatch(track({ artists: ['Other', 'The Killers'] }), cand)).toBe(true));
  it('picks first matching', () => expect(pickMatch(track(), [{ ...cand, title: 'No' }, cand])).toBe(cand));
});

describe('mapAnalysis', () => {
  const body = {
    acousticness: 0.72, danceability: 0.73, energy: 0.64, instrumentalness: 0, liveness: 0.14,
    loudness: -4.97, speechiness: 0.1, tempo: 98.07, valence: 0.8,
  };
  it('maps with unknown key/mode', () => {
    expect(mapAnalysis(body)).toEqual({
      tempo: 98.07, key: -1, mode: 0, energy: 0.64, danceability: 0.73, valence: 0.8,
      acousticness: 0.72, loudness: -4.97, instrumentalness: 0, source: 'analysis',
    });
  });
  it('keeps key/mode when present', () => expect(mapAnalysis({ ...body, key: 5, mode: 1 })).toMatchObject({ key: 5, mode: 1 }));
  it('rejects incomplete', () => {
    expect(mapAnalysis({ ...body, tempo: undefined })).toBeNull();
    expect(mapAnalysis(null)).toBeNull();
  });
});

describe('helpers', () => {
  it('parses retry-after', () => {
    expect(parseRetryAfterMs('{"error":"Too many request, retry after 9 seconds"}', null)).toBe(9000);
    expect(parseRetryAfterMs('', '3')).toBe(3000);
    expect(parseRetryAfterMs('', null)).toBeNull();
  });
  it('allowlists preview hosts', () => {
    expect(isPreviewUrl('https://cdnt-preview.dzcdn.net/x.mp3')).toBe(true);
    expect(isPreviewUrl('https://evil.com/x.mp3')).toBe(false);
    expect(isPreviewUrl('http://cdnt-preview.dzcdn.net/x.mp3')).toBe(false);
  });
});

describe('proxy allowlist', () => {
  const p = (m: string, path: string, qs = '') => resolveUpstream(m, path, new URLSearchParams(qs));
  it('allows isrc and search', () => {
    expect(p('GET', '/api/deezer/isrc/GBAHS1600463')).toBe('https://api.deezer.com/track/isrc:GBAHS1600463');
    expect(p('GET', '/api/deezer/search', 'q=a b&limit=5')).toBe('https://api.deezer.com/search?q=a+b&limit=5');
  });
  it('rejects everything else', () => {
    expect(p('POST', '/api/deezer/isrc/GBAHS1600463')).toBeNull();
    expect(p('GET', '/api/deezer/isrc/../x')).toBeNull();
    expect(p('GET', '/api/deezer/user/me')).toBeNull();
    expect(p('GET', '/api/deezer/search', 'q=a&url=http://x')).toBeNull();
    expect(p('GET', '/api/deezer/search', 'q=a&limit=999')).toBeNull();
    expect(p('GET', '/api/deezer/search')).toBeNull();
  });
});
