// DEV-ONLY: deterministic fake playlist for viewing the main UI without Spotify. Never imported in production.
import { attachFeatures, attachGenres, scaleFor } from '../domain';
import type { AudioFeatures, RawTrack, Track } from '../domain';

export const MOCK_DATA_MARKER = 'tonal-dev-mock-data';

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

const ADJ = ['Midnight', 'Neon', 'Velvet', 'Hollow', 'Golden', 'Paper', 'Electric', 'Slow', 'Burning', 'Quiet', 'Lost', 'Crystal', 'Wild', 'Faded', 'Silver'];
const NOUN = ['Hearts', 'Rivers', 'Machines', 'Summer', 'Echoes', 'Gardens', 'Satellites', 'Ghosts', 'Highways', 'Mirrors', 'Tides', 'Letters', 'Skyline', 'Static', 'Orchard'];
const FIRST = ['Nova', 'The', 'Lunar', 'Mara', 'Kite', 'Oslo', 'Juno', 'Pale', 'Ivory', 'Arc', 'Sable', 'Wren'];
const SECOND = ['Parade', 'Cartel', 'Weather', 'Choir', 'Assembly', 'Motel', 'Club', 'Lines', 'Division', 'Season', 'Harbor', 'Fires'];

const MOCK_GENRES = [
  'rock', 'classic rock', 'hard rock', 'art rock', 'psychedelic rock', 'garage rock', 'blues rock', 'folk rock',
  'heavy metal', 'thrash metal', 'metalcore', 'punk', 'pop punk', 'post-punk',
  'pop', 'dance pop', 'electropop', 'synthpop', 'k-pop', 'indie pop', 'indie rock', 'alternative rock', 'shoegaze', 'dream pop', 'bedroom pop',
  'hip hop', 'trap', 'rap', 'uk drill', 'boom bap', 'r&b', 'neo soul', 'soul', 'funk', 'disco', 'nu disco',
  'house', 'deep house', 'tech house', 'french house', 'techno', 'trance', 'drum and bass', 'dubstep', 'uk garage',
  'electronica', 'ambient', 'synthwave', 'downtempo', 'jazz', 'bebop', 'blues', 'country', 'bluegrass', 'folk', 'singer-songwriter',
  'classical', 'soundtrack', 'neoclassical', 'latin pop', 'reggaeton', 'salsa', 'reggae', 'dancehall', 'afrobeats', 'bollywood', 'christmas',
];

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function artFor(rand: () => number): string {
  const h1 = Math.floor(rand() * 360);
  const h2 = (h1 + 40 + Math.floor(rand() * 120)) % 360;
  const ang = Math.floor(rand() * 360);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><defs>` +
    `<linearGradient id="g" gradientTransform="rotate(${ang} .5 .5)"><stop offset="0" stop-color="hsl(${h1} 65% 55%)"/>` +
    `<stop offset="1" stop-color="hsl(${h2} 70% 35%)"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface MockPlaylist {
  raw: RawTrack[];
  tracks: Track[];
}

export function buildMock(n: number): MockPlaylist {
  const rand = mulberry32(1337);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const raw: RawTrack[] = [];
  const feats = new Map<string, AudioFeatures>();

  for (let i = 0; i < n; i++) {
    const id = `mock${String(i).padStart(5, '0')}`;
    let title = `${pick(ADJ)} ${pick(NOUN)}`;
    let artists = [`${pick(FIRST)} ${pick(SECOND)}`];
    if (rand() < 0.25) artists.push(`${pick(FIRST)} ${pick(SECOND)}`);
    if (i === 3) {
      title = 'An Extraordinarily Long Track Title That Keeps Going Well Past Any Reasonable Column Width (Extended Anniversary Remaster 2024)';
    }
    if (i === 7) {
      artists = Array.from({ length: 9 }, () => `${pick(FIRST)} ${pick(SECOND)}`);
    }
    if (i === 11) {
      title = 'Symphony No. 5 in C Minor, Op. 67: I. Allegro con brio – Live at the Grand Auditorium';
      artists = ['The Very Long Named Philharmonic Orchestra of Somewhere', 'Conductor With A Long Name'];
    }
    raw.push({
      id,
      uri: `spotify:track:${id}`,
      title,
      artists,
      artistIds: artists.map((a) => `mockartist-${a.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`),
      albumArt: artFor(rand),
      durationMs: Math.round((120 + rand() * 200) * 1000),
      isrc: null,
    });

    // Every ~12th track (and a few fixed ones) has no features.
    if (i % 12 === 5 || i === 1) continue;
    const energy = clamp(rand() * 0.8 + rand() * 0.2);
    const dance = clamp(0.5 * energy + rand() * 0.6 - 0.1);
    const valence = clamp(0.4 * dance + rand() * 0.7 - 0.05);
    const acoustic = clamp(1 - energy + (rand() - 0.5) * 0.4);
    const instrumental = rand() < 0.7 ? clamp(rand() * 0.1) : clamp(rand());
    const noKey = rand() < 0.05;
    feats.set(id, {
      tempo: Math.round((70 + rand() * 110) * 10) / 10,
      key: noKey ? -1 : Math.floor(rand() * 12),
      mode: rand() < 0.6 ? 1 : 0,
      energy,
      danceability: dance,
      valence,
      acousticness: acoustic,
      loudness: -20 + energy * 14 + rand() * 3,
      instrumentalness: instrumental,
      source: noKey ? 'analysis' : 'catalogue',
    });
  }

  const scale = scaleFor(feats.values());
  // Genres per artist from a separate seeded stream so the rest of the mock is unchanged.
  const grand = mulberry32(4242);
  const byArtist = new Map<string, string[]>();
  for (const r of raw) {
    for (const id of r.artistIds) {
      if (byArtist.has(id)) continue;
      const k = grand() < 0.1 ? 0 : 1 + Math.floor(grand() * 3.99);
      const gs = new Set<string>();
      for (let j = 0; j < k; j++) gs.add(MOCK_GENRES[Math.floor(grand() * MOCK_GENRES.length)]);
      byArtist.set(id, [...gs]);
    }
  }
  const tracks = attachGenres(attachFeatures(raw, feats, scale), raw, byArtist);
  return { raw, tracks };
}
