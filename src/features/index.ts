import type { AudioFeatures, LoadProgress, RawTrack } from '../domain/types';
import { readCache, readRecentMisses, writeCache, writeMiss } from './cache';
import { GAP_FILL_CONCURRENCY, gapFillTrack } from './gapFill';
import type { FeatureProvider } from './provider';
import { reccoBeatsProvider } from './reccoBeatsProvider';

export type { FeatureProvider } from './provider';

const CONCURRENCY = 4;

export interface GetFeaturesOptions {
  onProgress?: (p: LoadProgress) => void;
  /** Aborting stops gap-fill cleanly; what has been gathered so far is returned. */
  signal?: AbortSignal;
  provider?: FeatureProvider;
  /** Set false to skip the analysis phase. */
  gapFill?: boolean;
}

export async function getFeatures(
  tracks: RawTrack[],
  opts: GetFeaturesOptions = {},
): Promise<Map<string, AudioFeatures>> {
  const { onProgress, signal, provider = reccoBeatsProvider } = opts;
  const byId = new Map<string, RawTrack>();
  for (const t of tracks) if (!byId.has(t.id)) byId.set(t.id, t);
  const unique = [...byId.keys()];
  const total = unique.length;

  // Phase 1: cache, then catalogue lookup.
  const result = await readCache(unique);
  let done = result.size;
  onProgress?.({ phase: 'features', done, total });

  const misses = unique.filter((id) => !result.has(id));
  const chunks: string[][] = [];
  for (let i = 0; i < misses.length; i += provider.batchSize) {
    chunks.push(misses.slice(i, i + provider.batchSize));
  }

  let next = 0;
  let failed = 0;
  let lastError: unknown;
  async function worker() {
    while (next < chunks.length) {
      const chunk = chunks[next++];
      try {
        const got = await provider.fetchBatch(chunk);
        for (const [id, f] of got) result.set(id, f);
        await writeCache(got); // only found tracks; missing ones go to gap-fill
      } catch (e) {
        failed++;
        lastError = e;
      }
      done += chunk.length;
      onProgress?.({ phase: 'features', done, total });
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, chunks.length) }, worker));
  if (chunks.length > 0 && failed === chunks.length) throw lastError;

  // Phase 2: analyse previews for tracks the catalogue does not know.
  if (opts.gapFill === false || signal?.aborted) return result;
  const missing = unique.filter((id) => !result.has(id));
  if (!missing.length) return result;
  const known = await readRecentMisses(missing);
  const queue = missing.filter((id) => !known.has(id));
  if (!queue.length) return result;

  let analysed = 0;
  const report = () => onProgress?.({ phase: 'analysis', done: analysed, total: queue.length });
  report();
  let qi = 0;
  async function gapWorker() {
    while (qi < queue.length && !signal?.aborted) {
      const id = queue[qi++];
      const r = await gapFillTrack(byId.get(id)!, signal);
      if (r.kind === 'ok') {
        result.set(id, r.features);
        await writeCache(new Map([[id, r.features]]));
      } else if (r.kind === 'miss') {
        await writeMiss(id);
      }
      if (!signal?.aborted) {
        analysed++;
        report();
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(GAP_FILL_CONCURRENCY, queue.length) }, gapWorker));
  return result;
}
