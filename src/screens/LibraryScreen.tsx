import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  ScrollView,
  AppState,
  Alert,
} from 'react-native';
import { colors } from '../theme/colors';
import { usePermissions } from '../hooks/usePermissions';
import { getScreenshotCount, listScreenshots } from '../media/screenshotSource';
import {
  upsertAsset,
  countAll,
  markMissingAsDeleted,
} from '../db/repositories/mediaAssetsRepo';
import { countOcrResults } from '../db/repositories/ocrResultsRepo';
import {
  indexAssets,
  isRunning,
  pause,
  IndexProgress,
} from '../indexer/indexCoordinator';
import {
  getLatestIndexRun,
  countPendingJobs,
} from '../db/repositories/indexRunsRepo';
import { getDb } from '../db/database';
import { getCoverageStats, CoverageStats } from '../db/repositories/coverageRepo';
import SettingsScreen from './SettingsScreen';

type ScanState = 'idle' | 'scanning' | 'done' | 'error';

export default function LibraryScreen() {
  const { status, loading, request, manageSelection, refresh } = usePermissions();
  const [screenshotCount, setScreenshotCount] = useState<number | null>(null);
  const [dbCount, setDbCount] = useState<number | null>(null);
  const [ocrCount, setOcrCount] = useState<number | null>(null);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [scanStats, setScanStats] = useState<{ scanned: number; deleted: number } | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [indexProgress, setIndexProgress] = useState<IndexProgress | null>(null);
  const [hasPausedRun, setHasPausedRun] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [coverage, setCoverage] = useState<CoverageStats | null>(null);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    if (status === 'granted_full' || status === 'granted_partial') {
      refreshCounts();
    }
  }, [status]);

  const refreshCounts = useCallback(async () => {
    getScreenshotCount().then(setScreenshotCount);
    countAll().then(setDbCount);
    countOcrResults().then(setOcrCount);
    countPendingJobs().then(setPendingCount);
    getCoverageStats().then(setCoverage);
    const latestRun = await getLatestIndexRun();
    setHasPausedRun(latestRun?.status === 'paused');
  }, []);

  const handleScan = useCallback(async () => {
    if (scanState === 'scanning') return;
    setScanState('scanning');
    setScanStats(null);
    setScanError(null);

    try {
      let cursor: string | undefined;
      const seenIds: string[] = [];
      let totalScanned = 0;

      do {
        const { assets, nextCursor } = await listScreenshots(cursor);
        cursor = nextCursor;
        for (const asset of assets) {
          try {
            await upsertAsset({
              asset_id: asset.id,
              source_type: 'screenshot',
              uri: asset.uri,
              filename: asset.filename,
              album_name: asset.albumName,
              width: asset.width,
              height: asset.height,
              created_at: asset.createdAt,
              modified_at: asset.modifiedAt,
            });
            seenIds.push(asset.id);
            totalScanned++;
          } catch (e) {
            console.warn('[LibraryScreen] Failed to upsert asset:', e);
          }
        }
      } while (cursor);

      const deleted = await markMissingAsDeleted(seenIds);
      await refreshCounts();
      setScanStats({ scanned: totalScanned, deleted });
      setScanState('done');
    } catch (e: any) {
      setScanError(e?.message ?? 'Scan failed');
      setScanState('error');
    }
  }, [scanState, refreshCounts]);

  const handleIndexAll = useCallback(async () => {
    if (isRunning()) return;
    setIndexProgress(null);

    await indexAssets(null, (progress) => {
      setIndexProgress(progress);
      if (!progress.isRunning) {
        refreshCounts();
      }
    });
  }, [refreshCounts]);

  const handleResume = useCallback(async () => {
    if (isRunning()) return;
    setHasPausedRun(false);
    await handleIndexAll();
  }, [handleIndexAll]);

  const handlePause = useCallback(() => {
    pause();
  }, []);

  const handleReindexAll = useCallback(() => {
    Alert.alert(
      'Reindex All Screenshots',
      'This will delete all indexed search data and re-scan everything from scratch. This may take several minutes.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reindex',
          style: 'destructive',
          onPress: async () => {
            const db = getDb();
            await db.execute('DELETE FROM ocr_results');
            await db.execute('DELETE FROM image_labels');
            await db.execute('DELETE FROM barcode_results');
            await db.execute('DELETE FROM asset_search_fts');
            await db.execute(
              `UPDATE index_jobs SET status = 'pending', attempts = 0, last_error = NULL`
            );
            await refreshCounts();
            setIndexProgress(null);
            await handleIndexAll();
          },
        },
      ]
    );
  }, [handleIndexAll, refreshCounts]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (status === 'undetermined' || status === 'denied') {
    return (
      <View style={styles.centered}>
        <Text style={styles.headline}>Search what you remember</Text>
        <Text style={styles.body}>
          Memory Search indexes your screenshots entirely on your device.
          Nothing is uploaded or shared.
        </Text>
        <TouchableOpacity style={styles.button} onPress={request}>
          <Text style={styles.buttonText}>Allow Access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (status === 'permanently_denied') {
    return (
      <View style={styles.centered}>
        <Text style={styles.headline}>Permission required</Text>
        <Text style={styles.body}>
          Open Settings and grant photo access to use Memory Search.
        </Text>
        <TouchableOpacity style={styles.button} onPress={() => Linking.openSettings()}>
          <Text style={styles.buttonText}>Open Settings</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isIndexing = indexProgress?.isRunning === true;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Header row with gear icon */}
      <View style={styles.headerRow}>
        <Text style={styles.headline}>Library</Text>
        <TouchableOpacity
          onPress={() => setShowSettings(true)}
          style={styles.gearButton}
        >
          <Text style={styles.gearIcon}>⚙</Text>
        </TouchableOpacity>
      </View>

      {status === 'granted_partial' && (
        <TouchableOpacity style={styles.warningBanner} onPress={manageSelection}>
          <Text style={styles.warningText}>Limited access — only some screenshots visible.</Text>
          <Text style={styles.warningAction}>Tap to manage selection →</Text>
        </TouchableOpacity>
      )}

      {scanState === 'error' && scanError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>Scan error: {scanError}</Text>
        </View>
      )}

      {/* Count cards */}
      <View style={styles.row}>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>On device</Text>
          <Text style={styles.cardCount}>
            {screenshotCount === null ? '—' : screenshotCount.toLocaleString()}
          </Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>In database</Text>
          <Text style={[styles.cardCount, { color: colors.primary }]}>
            {dbCount === null ? '—' : dbCount.toLocaleString()}
          </Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Indexed</Text>
          <Text style={[styles.cardCount, { color: colors.success }]}>
            {ocrCount === null ? '—' : ocrCount.toLocaleString()}
          </Text>
        </View>
      </View>

      {scanStats && (
        <View style={styles.statsCard}>
          <Text style={styles.statsText}>
            Last scan: {scanStats.scanned.toLocaleString()} found
            {scanStats.deleted > 0 ? ` · ${scanStats.deleted} removed` : ' · no changes'}
          </Text>
        </View>
      )}

      {/* Search Coverage card */}
      {coverage !== null && coverage.totalIndexed > 0 && (
        <View style={styles.coverageCard}>
          <Text style={styles.coverageTitle}>Search Coverage</Text>
          <View style={styles.coverageRow}>
            <Text style={styles.coverageLabel}>Screenshots indexed</Text>
            <Text style={styles.coverageValue}>{coverage.totalIndexed.toLocaleString()}</Text>
          </View>
          <View style={styles.coverageRow}>
            <Text style={styles.coverageLabel}>Searchable by text</Text>
            <Text style={styles.coverageValue}>{coverage.searchableByText.toLocaleString()}</Text>
          </View>
          <View style={styles.coverageRow}>
            <Text style={styles.coverageLabel}>Searchable by visual labels</Text>
            <Text style={styles.coverageValue}>{coverage.searchableByLabels.toLocaleString()}</Text>
          </View>
          {coverage.withBarcodes > 0 && (
            <View style={styles.coverageRow}>
              <Text style={styles.coverageLabel}>With QR / barcodes</Text>
              <Text style={styles.coverageValue}>{coverage.withBarcodes.toLocaleString()}</Text>
            </View>
          )}
          {coverage.visualOnly > 0 && (
            <View style={styles.coverageRow}>
              <Text style={styles.coverageLabel}>Visual only / no text</Text>
              <Text style={[styles.coverageValue, { color: colors.textHint }]}>
                {coverage.visualOnly.toLocaleString()}
              </Text>
            </View>
          )}
          {coverage.failedOrSkipped > 0 && (
            <View style={styles.coverageRow}>
              <Text style={styles.coverageLabel}>Failed or skipped</Text>
              <Text style={[styles.coverageValue, { color: colors.error }]}>
                {coverage.failedOrSkipped.toLocaleString()}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Indexing progress card */}
      {indexProgress && (
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>
              {isIndexing ? 'Indexing…' : indexProgress.isPaused ? 'Paused' : 'Up to date'}
            </Text>
            {indexProgress.avgLatencyMs > 0 && (
              <Text style={styles.progressMeta}>
                ~{indexProgress.avgLatencyMs}ms/image
              </Text>
            )}
          </View>
          <Text style={styles.progressCount}>
            {indexProgress.processed.toLocaleString()} of {indexProgress.total.toLocaleString()}
          </Text>
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: indexProgress.total > 0
                    ? `${Math.min(100, (indexProgress.processed / indexProgress.total) * 100)}%`
                    : '0%',
                },
              ]}
            />
          </View>
          {(indexProgress.failed > 0 || indexProgress.skipped > 0) && (
            <Text style={styles.progressError}>
              {indexProgress.failed > 0 ? `${indexProgress.failed} failed` : ''}
              {indexProgress.failed > 0 && indexProgress.skipped > 0 ? ' · ' : ''}
              {indexProgress.skipped > 0 ? `${indexProgress.skipped} skipped` : ''}
            </Text>
          )}
        </View>
      )}

      {/* Paused run recovery */}
      {hasPausedRun && !isIndexing && (
        <View style={styles.pausedBanner}>
          <Text style={styles.pausedText}>
            Indexing was paused. {pendingCount ?? 0} screenshots remaining.
          </Text>
          <TouchableOpacity onPress={handleResume}>
            <Text style={styles.pausedAction}>Resume →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Primary CTA */}
      <TouchableOpacity
        style={[styles.button, scanState === 'scanning' && styles.buttonDisabled]}
        onPress={handleScan}
        disabled={scanState === 'scanning'}
      >
        {scanState === 'scanning' ? (
          <ActivityIndicator color={colors.textPrimary} />
        ) : (
          <Text style={styles.buttonText}>
            {dbCount === 0 || dbCount === null
              ? 'Make My Screenshots Searchable'
              : 'Scan for New Screenshots'}
          </Text>
        )}
      </TouchableOpacity>

      {/* Index all button */}
      {dbCount !== null && dbCount > 0 && !isIndexing && (
        <TouchableOpacity style={styles.testButton} onPress={handleIndexAll}>
          <Text style={styles.testButtonText}>
            {(ocrCount ?? 0) === 0 ? 'Index All Screenshots' : 'Index New Screenshots'}
          </Text>
        </TouchableOpacity>
      )}

      {/* Pause button while indexing */}
      {isIndexing && (
        <TouchableOpacity style={styles.testButton} onPress={handlePause}>
          <Text style={styles.testButtonText}>Pause Indexing</Text>
        </TouchableOpacity>
      )}

      {/* Reindex all */}
      {(ocrCount ?? 0) > 0 && !isIndexing && (
        <TouchableOpacity style={styles.dangerButton} onPress={handleReindexAll}>
          <Text style={styles.dangerButtonText}>Reindex All</Text>
        </TouchableOpacity>
      )}

      {/* Settings overlay */}
      {showSettings && (
        <SettingsScreen onClose={() => setShowSettings(false)} />
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 24, paddingTop: 48, paddingBottom: 48 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headline: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  gearButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearIcon: {
    fontSize: 18,
    color: colors.textSecondary,
  },
  body: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  warningBanner: {
    backgroundColor: colors.surfaceVariant,
    borderLeftWidth: 3,
    borderLeftColor: colors.warning,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  warningText: { color: colors.warning, fontSize: 13, marginBottom: 4 },
  warningAction: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  errorBanner: {
    backgroundColor: colors.surfaceVariant,
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorText: { color: colors.error, fontSize: 13 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  cardCount: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.success,
  },
  statsCard: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  statsText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  coverageCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  coverageTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  coverageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  coverageLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    flex: 1,
  },
  coverageValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success,
  },
  progressCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  progressMeta: {
    fontSize: 12,
    color: colors.textHint,
  },
  progressCount: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 10,
  },
  progressBarBg: {
    height: 4,
    backgroundColor: colors.surfaceVariant,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: 4,
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  progressError: {
    fontSize: 12,
    color: colors.error,
    marginTop: 4,
  },
  pausedBanner: {
    backgroundColor: colors.surfaceVariant,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pausedText: {
    fontSize: 13,
    color: colors.textSecondary,
    flex: 1,
  },
  pausedAction: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
    marginLeft: 8,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    marginTop: 8,
    minHeight: 56,
    justifyContent: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  testButton: {
    backgroundColor: colors.surfaceVariant,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    marginTop: 12,
    minHeight: 52,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
  },
  testButtonText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  dangerButton: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    marginTop: 12,
    minHeight: 52,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.error,
  },
  dangerButtonText: {
    color: colors.error,
    fontSize: 14,
    fontWeight: '600',
  },
});