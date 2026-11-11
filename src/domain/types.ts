// Shared contract. Every module codes against these types.

export const CHANNELS = [
  'tempo',
  'key',
  'energy',
  'dance',
  'mood',
  'acoustic',
  'loudness',
  'instrumental',
] as const;
export type Channel = (typeof CHANNELS)[number];

/** Raw values as returned by Spotify's audio-features endpoint. */
export interface AudioFeatures {
  tempo: number; // BPM
  key: number; // pitch class 0-11, -1 unknown
  mode: number; // 1 major, 0 minor
  energy: number;
  danceability: number;
  valence: number;
  acousticness: number;
  loudness: number; // dB
  instrumentalness: number;
  /** Where the values came from; absent on legacy cache entries (= catalogue). */
  source?: 'catalogue' | 'analysis';
}

export interface Camelot {
  n: number; // 1-12
  letter: 'A' | 'B'; // A minor, B major
}

/** Track as returned by the Spotify layer, before features are attached. */
export interface RawTrack {
  id: string;
  uri: string;
  title: string;
  artists: string[];
  /** Spotify artist ids, parallel to `artists` (null ids skipped, so may be shorter). */
  artistIds: string[];
  albumArt: string | null;
  durationMs: number;
  /** Spotify external_ids.isrc; null when Spotify omits it. */
  isrc: string | null;
}

/** Track with features attached and normalised. features/norm/camelot are null when no data exists. */
export interface Track extends RawTrack {
  features: AudioFeatures | null;
  norm: Record<Channel, number> | null; // each 0-1, clamped
  camelot: Camelot | null;
  /** Deduped union of the artists' Spotify genres, lowercase; [] if none. */
  genres: string[];
}

export interface PlaylistSummary {
  id: string;
  name: string;
  imageUrl: string | null;
  trackCount: number;
}

export interface Range {
  lo: number;
  hi: number;
}
export type Ranges = Record<Channel, Range>;

export type SortKey = 'match' | 'index' | Channel;

export interface LoadProgress {
  phase: 'tracks' | 'features' | 'analysis' | 'genres';
  done: number;
  total: number;
}

export type GenreMode = 'any' | 'all';
export interface GenreFilter {
  keep: string[];
  drop: string[];
  mode: GenreMode;
}
