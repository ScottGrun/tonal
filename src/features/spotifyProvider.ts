import type { AudioFeatures } from '../domain/types';
import { ENDPOINTS, request } from '../spotify/api';
import type { FeatureProvider } from './provider';

interface ApiFeatures extends AudioFeatures {
  id: string;
}

export const spotifyProvider: FeatureProvider = {
  batchSize: 100,
  async fetchBatch(ids) {
    const out = new Map<string, AudioFeatures>();
    if (!ids.length) return out;
    const res = await request<{ audio_features: (ApiFeatures | null)[] }>(ENDPOINTS.audioFeatures, {
      query: { ids: ids.join(',') },
    });
    for (const f of res.audio_features ?? []) {
      if (!f) continue;
      out.set(f.id, {
        tempo: f.tempo,
        key: f.key,
        mode: f.mode,
        energy: f.energy,
        danceability: f.danceability,
        valence: f.valence,
        acousticness: f.acousticness,
        loudness: f.loudness,
        instrumentalness: f.instrumentalness,
      });
    }
    return out;
  },
};
