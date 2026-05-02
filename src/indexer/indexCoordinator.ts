import { InteractionManager } from 'react-native';
import { resolveUri } from '../media/screenshotSource';
import { recognizeText } from '../ocr/ocrService';
import { labelImage, buildLabelsText } from '../vision/imageLabelingService';
import { detectBarcodes, buildBarcodeText } from '../vision/barcodeService';
import { upsertOcrResult } from '../db/repositories/ocrResultsRepo';
import { upsertImageLabels } from '../db/repositories/imageLabelsRepo';
import { buildDateText } from '../search/dateText';
import { getDb } from '../db/database';
import {
  getPendingAssetIds,
  getAssetUriById,
  markRunning,
  markDone,
  markFailed,
} from '../db/repositories/indexJobsRepo';
import {
  createIndexRun,
  updateIndexRun,
  completeIndexRun,
  pauseIndexRun,
} from '../db/repositories/indexRunsRepo';
import { MediaAsset } from '../media/types';

export interface IndexProgress {
  processed: number;
  total: number;
  succeeded: number;
  failed: number;
  skipped: number;
  isRunning: boolean;
  isPaused: boolean;
  avgLatencyMs: number;
}

type ProgressCallback = (progress: IndexProgress) => void;

// Module-level state
let _running = false;
let _shouldStop = false;
let _currentRunId: number | null = null;
const _latencyWindow: number[] = [];

export function isRunning(): boolean {
  return _running;
}

export function pause(): void {
  _shouldStop = true;
}

function updateLatency(ms: number): void {
  _latencyWindow.push(ms);
  if (_latencyWindow.length > 20) _latencyWindow.shift();
}

function avgLatency(): number {
  if (_latencyWindow.length === 0) return 0;
  return Math.round(
    _latencyWindow.reduce((a, b) => a + b, 0) / _latencyWindow.length
  );
}

async function optimizeFts(): Promise<void> {
  try {
    const db = getDb();
    await db.execute(
      `INSERT INTO asset_search_fts(asset_search_fts) VALUES('optimize')`
    );
    await db.execute('PRAGMA optimize');
    console.log('[indexCoordinator] FTS optimized');
  } catch (e) {
    console.warn('[indexCoordinator] FTS optimize failed:', e);
  }
}

export async function indexAssets(
  limit: number | null,
  onProgress: ProgressCallback
): Promise<void> {
  if (_running) {
    console.log('[indexCoordinator] Already running');
    return;
  }

  _running = true;
  _shouldStop = false;
  _latencyWindow.length = 0;

  const runId = await createIndexRun();
  _currentRunId = runId;

  const pendingIds = await getPendingAssetIds(limit ?? undefined);
  const total = pendingIds.length;
  let processed = 0;
  let succeeded = 0;
  let failed = 0;
  const skipped = 0;

  console.log(`[indexCoordinator] Starting run ${runId} — ${total} assets`);

  onProgress({
    processed,
    total,
    succeeded,
    failed,
    skipped,
    isRunning: true,
    isPaused: false,
    avgLatencyMs: 0,
  });

  const BATCH_SIZE = 10;

  for (let i = 0; i < pendingIds.length; i += BATCH_SIZE) {
    if (_shouldStop) {
      console.log('[indexCoordinator] Pausing after batch');
      await pauseIndexRun(runId);
      break;
    }

    const batch = pendingIds.slice(i, i + BATCH_SIZE);

    for (const assetDbId of batch) {
      if (_shouldStop) break;

      const imageStart = Date.now();
      await markRunning(assetDbId);

      try {
        const row = await getAssetUriById(assetDbId);
        if (!row) {
          await markFailed(assetDbId, 'Asset not found');
          failed++;
          continue;
        }

        const asset: MediaAsset = {
          id: row.asset_id,
          uri: row.uri,
          filename: null,
          albumName: 'Screenshots',
          width: 0,
          height: 0,
          createdAt: row.created_at,
          modifiedAt: row.created_at,
          sourceType: 'screenshot',
        };

        const fileUri = await resolveUri(asset);

        // Serialize — never Promise.all these calls
        const ocrResult = await recognizeText(fileUri);
        await upsertOcrResult({ assetDbId, result: ocrResult });

        const labelResult = await labelImage(fileUri);
        await upsertImageLabels(assetDbId, labelResult.labels);

        const barcodeResult = await detectBarcodes(fileUri);

        const dateText = buildDateText(row.created_at);
        const labelsText = buildLabelsText(labelResult.labels);
        const barcodeText = buildBarcodeText(barcodeResult.barcodes);

        const db = getDb();
        await db.execute(
          'DELETE FROM asset_search_fts WHERE asset_id = ?',
          [String(assetDbId)]
        );
        await db.execute(
          `INSERT INTO asset_search_fts
             (ocr_text, labels_text, date_text, barcode_text, asset_id)
           VALUES (?, ?, ?, ?, ?)`,
          [ocrResult.text, labelsText, dateText, barcodeText, String(assetDbId)]
        );

        await markDone(assetDbId);
        processed++;
        succeeded++;

        const imageMs = Date.now() - imageStart;
        updateLatency(imageMs);

        onProgress({
          processed,
          total,
          succeeded,
          failed,
          skipped,
          isRunning: true,
          isPaused: false,
          avgLatencyMs: avgLatency(),
        });

        console.log(
          `[indexCoordinator] ${processed}/${total} — ${imageMs}ms — blocks: ${ocrResult.blockCount}`
        );

        // Yield between images to keep UI responsive
        await new Promise((r) => setTimeout(r, 0));
      } catch (e: any) {
        const msg = String(e?.message ?? e);
        console.warn(`[indexCoordinator] Failed ${assetDbId}:`, msg);
        await markFailed(assetDbId, msg);
        failed++;

        onProgress({
          processed,
          total,
          succeeded,
          failed,
          skipped,
          isRunning: true,
          isPaused: false,
          avgLatencyMs: avgLatency(),
        });
      }
    }

    // Update index_runs after each batch
    await updateIndexRun(runId, processed, succeeded, failed);

    // Defer next batch behind any pending interactions
    await new Promise((r) =>
      InteractionManager.runAfterInteractions(() => r(undefined))
    );
  }

  if (!_shouldStop) {
    await completeIndexRun(runId);
    await optimizeFts();
    console.log('[indexCoordinator] Complete');
  }

  _running = false;

  onProgress({
    processed,
    total,
    succeeded,
    failed,
    skipped,
    isRunning: false,
    isPaused: _shouldStop,
    avgLatencyMs: avgLatency(),
  });
}