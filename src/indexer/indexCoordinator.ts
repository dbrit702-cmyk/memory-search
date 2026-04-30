import { screenshotSource } from '../media/screenshotSource';
import { toFileUri, recognizeText } from '../ocr/ocrService';
import { labelImage, getIndexableLabels, buildDateText } from '../ocr/labelingService';
import { upsertAsset, findByAssetId } from '../db/repositories/mediaAssetsRepo';
import { upsertOcrResult } from '../db/repositories/ocrResultsRepo';
import { upsertLabels } from '../db/repositories/imageLabelsRepo';
import { upsertAssetSearch } from '../db/repositories/assetSearchRepo';
import {
  enqueueJobs,
  getNextPendingBatch,
  markRunning,
  markDone,
  markFailed,
  clearAllJobs,
  countPending,
} from '../db/repositories/indexJobsRepo';
import {
  createRun,
  updateRun,
  completeRun,
  pauseRun,
  failRun,
} from '../db/repositories/indexRunsRepo';
import { logger } from '../utils/logger';

export interface IndexProgress {
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  status: 'running' | 'paused' | 'completed' | 'failed' | 'idle';
}

type ProgressCallback = (progress: IndexProgress) => void;

let isRunning = false;
let isPaused = false;
let currentRunId: number | null = null;
let progressCallback: ProgressCallback | null = null;

let processed = 0;
let succeeded = 0;
let failed = 0;
let total = 0;
let jobsEnqueued = false;

export function onProgress(cb: ProgressCallback): void {
  progressCallback = cb;
}

function emitProgress(status: IndexProgress['status']): void {
  progressCallback?.({ total, processed, succeeded, failed, status });
}

async function runLoop(): Promise<void> {
  const BATCH_SIZE = 10;

  while (countPending() > 0) {
    if (isPaused) {
      if (currentRunId) pauseRun(currentRunId);
      emitProgress('paused');
      isRunning = false;
      return;
    }

    const batch = getNextPendingBatch(BATCH_SIZE);

    for (const assetDbId of batch) {
      if (isPaused) break;

      markRunning(assetDbId);

      try {
        const db_result = await import('../db/database').then(m =>
          m.getDatabase().executeSync(
            'SELECT id, asset_id, uri, created_at FROM media_assets WHERE id = ?',
            [assetDbId]
          )
        );

        const row = db_result.rows?.[0] as any;
        if (!row) {
          markFailed(assetDbId, 'Asset not found');
          failed++;
          processed++;
          continue;
        }

        const fileUri = await toFileUri(row.uri, row.asset_id);

        // Step 1 — OCR
        const ocrResult = await recognizeText(fileUri);
        upsertOcrResult(
          assetDbId,
          ocrResult.text,
          ocrResult.hasText,
          ocrResult.wordCount,
          ocrResult.durationMs
        );

        // Step 2 — Image labeling + barcode detection
        const labelResult = await labelImage(fileUri);
        upsertLabels(assetDbId, labelResult.labels);

        // Step 3 — Build combined search index
        const indexableLabels = getIndexableLabels(labelResult.labels);
        const barcodeText = labelResult.barcodes
          .map(b => b.rawValue)
          .join(' ');
        const dateText = buildDateText(row.created_at);

        const labelsText = [
          ...indexableLabels,
          barcodeText,
        ].filter(s => s.length > 0).join(' ');

        upsertAssetSearch(
          assetDbId,
          ocrResult.text,
          labelsText,
          dateText
        );

        markDone(assetDbId);
        succeeded++;
      } catch (e: any) {
        markFailed(assetDbId, e.message);
        failed++;
        logger.error('indexCoordinator: error indexing asset', assetDbId, e.message);
      }

      processed++;

      if (currentRunId) {
        updateRun(currentRunId, processed, succeeded, failed);
      }

      emitProgress('running');
      await new Promise(r => setTimeout(r, 0));
    }

    await new Promise(r => setTimeout(r, 16));
  }

  if (currentRunId) completeRun(currentRunId);
  emitProgress('completed');
  logger.log('indexCoordinator: completed. succeeded=' + succeeded + ' failed=' + failed);
  isRunning = false;
}

export async function start(): Promise<void> {
  if (isRunning) return;
  isRunning = true;
  isPaused = false;

  try {
    if (!jobsEnqueued) {
      logger.log('indexCoordinator: enqueueing all assets');
      processed = 0;
      succeeded = 0;
      failed = 0;

      clearAllJobs();

      const seenAssetIds: string[] = [];
      let cursor: string | undefined = undefined;

      do {
        const { assets, nextCursor } = await screenshotSource.listAssets(cursor);
        for (const asset of assets) {
          upsertAsset(asset);
          seenAssetIds.push(asset.id);
        }
        cursor = nextCursor;
      } while (cursor);

      total = seenAssetIds.length;
      logger.log('indexCoordinator: total assets:', total);

      const assetDbIds: number[] = [];
      for (const assetId of seenAssetIds) {
        const row = findByAssetId(assetId);
        if (row) assetDbIds.push(row.id);
      }

      enqueueJobs(assetDbIds);
      currentRunId = createRun(total);
      jobsEnqueued = true;
    } else {
      logger.log('indexCoordinator: resuming from pause, pending=' + countPending());
    }

    emitProgress('running');
    await runLoop();
  } catch (e: any) {
    if (currentRunId) failRun(currentRunId);
    emitProgress('failed');
    logger.error('indexCoordinator: fatal error', e.message);
    isRunning = false;
  }
}

export function pause(): void {
  if (isRunning) {
    isPaused = true;
    logger.log('indexCoordinator: pause requested');
  }
}

export function resume(): void {
  if (!isRunning) {
    start();
  }
}

export function clear(): void {
  clearAllJobs();
  currentRunId = null;
  processed = 0;
  succeeded = 0;
  failed = 0;
  total = 0;
  isRunning = false;
  isPaused = false;
  jobsEnqueued = false;
}

export function getStatus(): IndexProgress {
  return {
    total,
    processed,
    succeeded,
    failed,
    status: isRunning ? 'running' : isPaused ? 'paused' : 'idle',
  };
}