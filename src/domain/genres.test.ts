import { describe, expect, it } from 'vitest';
import { attachGenres, familyOf, GENRE_FAMILIES, genreIndex, passesGenre } from './genres';
import type { RawTrack, Track } from './types';

const T = (id: string, genres: string[]) => ({ id, genres }) as unknown as Track;

describe('familyOf', () => {
  const cases: [string, string][] = [
    ['tech house', 'House'], ['deep house', 'House'], ['french house', 'House'], ['progressive house', 'House'],
    ['funk rock', 'Rock'], ['blues rock', 'Rock'], ['classic rock', 'Rock'], ['art rock', 'Rock'], ['garage rock', 'Rock'],
    ['nu disco', 'Funk & Disco'], ['funk', 'Funk & Disco'], ['disco', 'Funk & Disco'],
    ['drum and bass', 'Bass & Breaks'], ['dubstep', 'Bass & Breaks'], ['uk garage', 'Bass & Breaks'],
    ['k-pop', 'Pop'], ['dance pop', 'Pop'], ['electropop', 'Pop'], ['synthpop', 'Pop'], ['pop rock', 'Pop'],
    ['trap', 'Hip Hop'], ['hip hop', 'Hip Hop'], ['uk drill', 'Hip Hop'], ['jazz rap', 'Hip Hop'], ['pop rap', 'Hip Hop'],
    ['synthwave', 'Electronic'], ['ambient', 'Electronic'], ['trip hop', 'Electronic'], ['edm', 'Electronic'],
    ['techno', 'Techno & Trance'], ['dub techno', 'Techno & Trance'], ['psytrance', 'Techno & Trance'],
    ['heavy metal', 'Metal'], ['rap metal', 'Metal'], ['metalcore', 'Metal'],
    ['pop punk', 'Punk'], ['hardcore punk', 'Punk'], ['emo', 'Punk'], ['post-punk', 'Indie & Alternative'],
    ['indie pop', 'Indie & Alternative'], ['indie rock', 'Indie & Alternative'], ['shoegaze', 'Indie & Alternative'], ['dream pop', 'Indie & Alternative'],
    ['neo soul', 'R&B & Soul'], ['r&b', 'R&B & Soul'], ['gospel', 'R&B & Soul'], ['motown', 'R&B & Soul'], ['new jack swing', 'R&B & Soul'],
    ['jazz', 'Jazz & Blues'], ['bebop', 'Jazz & Blues'], ['delta blues', 'Jazz & Blues'], ['soul jazz', 'Jazz & Blues'],
    ['country', 'Folk & Country'], ['bluegrass', 'Folk & Country'], ['indie folk', 'Indie & Alternative'], ['country pop', 'Folk & Country'],
    ['classical', 'Classical & Soundtrack'], ['soundtrack', 'Classical & Soundtrack'], ['baroque', 'Classical & Soundtrack'],
    ['reggaeton', 'Latin'], ['latin pop', 'Latin'], ['salsa', 'Latin'], ['trap latino', 'Latin'],
    ['reggae', 'Reggae & Caribbean'], ['dancehall', 'Reggae & Caribbean'], ['ska', 'Reggae & Caribbean'], ['rocksteady', 'Reggae & Caribbean'],
    ['afrobeats', 'World'], ['bollywood', 'World'], ['amapiano', 'House'],
    ['christmas', 'Other'], ['comedy', 'Other'],
  ];
  it.each(cases)('%s -> %s', (g, fam) => expect(familyOf(g)).toBe(fam));
  it('only returns known families', () => {
    for (const [g] of cases) expect(GENRE_FAMILIES).toContain(familyOf(g));
  });
});

describe('passesGenre', () => {
  const t = T('a', ['rock', 'indie rock']);
  it('empty filter passes', () => expect(passesGenre(t, { keep: [], drop: [], mode: 'any' })).toBe(true));
  it('any / all', () => {
    expect(passesGenre(t, { keep: ['rock', 'jazz'], drop: [], mode: 'any' })).toBe(true);
    expect(passesGenre(t, { keep: ['rock', 'jazz'], drop: [], mode: 'all' })).toBe(false);
    expect(passesGenre(t, { keep: ['rock', 'indie rock'], drop: [], mode: 'all' })).toBe(true);
  });
  it('drop wins', () => expect(passesGenre(t, { keep: ['rock'], drop: ['indie rock'], mode: 'any' })).toBe(false));
  it('genreless track fails keep, passes drop-only', () => {
    expect(passesGenre(T('b', []), { keep: ['rock'], drop: [], mode: 'any' })).toBe(false);
    expect(passesGenre(T('b', []), { keep: [], drop: ['rock'], mode: 'any' })).toBe(true);
  });
});

describe('attachGenres / genreIndex', () => {
  const raw = [{ id: 'a', artistIds: ['x', 'y'] }, { id: 'b', artistIds: ['z'] }] as unknown as RawTrack[];
  const tracks = [T('a', []), T('b', [])];
  const out = attachGenres(tracks, raw, new Map([['x', ['rock', 'pop']], ['y', ['pop']], ['z', []]]));
  it('unions and dedupes', () => {
    expect(out[0].genres).toEqual(['rock', 'pop']);
    expect(out[1].genres).toEqual([]);
  });
  it('indexes counts', () => {
    const idx = genreIndex([out[0], T('c', ['pop'])]);
    expect(idx).toEqual([
      { name: 'pop', family: 'Pop', count: 2 },
      { name: 'rock', family: 'Rock', count: 1 },
    ]);
  });
});
