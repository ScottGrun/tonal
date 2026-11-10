import type { AudioFeatures } from '../domain/types';

export interface FeatureProvider {
  /** Max ids per fetchBatch call. */
  batchSize: number;
  /** Ids without data are absent from the returned map. */
  fetchBatch(ids: string[]): Promise<Map<string, AudioFeatures>>;
}
