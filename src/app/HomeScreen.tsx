import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  AppState,
  AppStateStatus,
} from 'react-native';
import { usePermissions } from '../permissions/usePermissions';
import { screenshotSource } from '../media/screenshotSource';
import { theme } from './theme';
import { getDatabase } from '../db/database';
import { initializeDatabase } from '../db/migrations/001_init';
import {
  upsertAsset,
  markMissingAsDeleted,
  countAll,
  countDeleted,
} from '../db/repositories/mediaAssetsRepo';
import { checkPermission } from '../permissions/permissionsService';
import { countIndexed } from '../db/repositories/ocrResultsRepo';
import * as indexCoordinator from '../indexer/indexCoordinator';
import { IndexProgress } from '../indexer/indexCoordinator';

interface Props {
  onOpenSettings: () => void;
}

export default function HomeScreen({ onOpenSettings }: Props) {
  const { permissionState, request, openAppSettings } = usePermissions();
  const [screenshotCount, setScreenshotCount] = React.useState<number | null>(null);
  const [dbCount, setDbCount] = React.useState<number | null>(null);
  const [deletedCount, setDeletedCount] = React.useState<number | null>(null);
  const [indexedCount, setIndexedCount] = React.useState<number>(0);
  const [scanning, setScanning] = React.useState(false);
  const [scanStatus, setScanStatus] = React.useState('');
  const [scanError, setScanError] = React.useState('');
  const [indexProgress, setIndexProgress] = React.useState<IndexProgress | null>(null);
  const scanCancelledRef = React.useRef(false);

  React.useEffect(() => {
    const db = getDatabase();
    initializeDatabase(db);
    refreshDbCounts();

    indexCoordinator.onProgress((progress) => {
      setIndexProgress(progress);
      if (progress.status === 'completed' || progress.status === 'paused') {
        refreshDbCounts();
      }
    });
  }, []);

  React.useEffect(() => {
    if (permissionState === 'granted-full' || permissionState === 'granted-partial') {
      countScreenshots();
    }
  }, [permissionState]);

  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, [scanning]);

  function handleAppStateChange(state: AppStateStatus) {
    if (state === 'background') {
      if (scanning) {
        scanCancelledRef.current = true;
        setScanStatus('Scan paused - app went to background');
      }
      indexCoordinator.pause();
    }
  }

  async function countScreenshots() {
    let total = 0;
    let cursor: string | undefined = undefined;
    try {
      do {
        const { assets, nextCursor } = await screenshotSource.listAssets(cursor);
        total += assets.length;
        cursor = nextCursor;
      } while (cursor);
      setScreenshotCount(total);
    } catch (e) {
      setScreenshotCount(0);
    }
  }

  function refreshDbCounts() {
    setDbCount(countAll());
    setDeletedCount(countDeleted());
    setIndexedCount(countIndexed());
  }

  async function scanNow() {
    setScanError('');
    setScanStatus('');
    scanCancelledRef.current = false;

    const currentPermission = await checkPermission();
    if (currentPermission !== 'granted-full' && currentPermission !== 'granted-partial') {
      setScanError('Permission was revoked. Please grant access and try again.');
      return;
    }

    setScanning(true);
    setScanStatus('Starting scan...');
    const seenAssetIds: string[] = [];
    let cursor: string | undefined = undefined;
    let total = 0;
    let errors = 0;

    try {
      do {
        if (scanCancelledRef.current) {
          setScanStatus('Scan paused at ' + total + ' screenshots.');
          setScanning(false);
          refreshDbCounts();
          return;
        }

        const midScanPermission = await checkPermission();
        if (midScanPermission !== 'granted-full' && midScanPermission !== 'granted-partial') {
          setScanError('Permission revoked during scan. ' + total + ' screenshots saved.');
          setScanning(false);
          refreshDbCounts();
          return;
        }

        const { assets, nextCursor } = await screenshotSource.listAssets(cursor);

        if (assets.length === 0 && !cursor) {
          setScanStatus('No screenshots found in album.');
          setScanning(false);
          refreshDbCounts();
          return;
        }

        for (const asset of assets) {
          try {
            upsertAsset(asset);
            seenAssetIds.push(asset.id);
            total++;
          } catch (e: any) {
            errors++;
          }
          if (total % 50 === 0) {
            setScanStatus('Scanned ' + total + ' screenshots...');
          }
        }
        cursor = nextCursor;
      } while (cursor);

      markMissingAsDeleted(seenAssetIds);
      refreshDbCounts();

      if (errors > 0) {
        setScanStatus('Done. ' + total + ' saved, ' + errors + ' errors.');
      } else {
        setScanStatus('Done! ' + total + ' screenshots saved.');
      }
    } catch (e: any) {
      setScanError('Scan failed: ' + e.message);
    } finally {
      setScanning(false);
    }
  }

  function startIndexing() {
    indexCoordinator.start();
  }

  function pauseIndexing() {
    indexCoordinator.pause();
  }

  function getProgressPercent(): number {
    if (!indexProgress || indexProgress.total === 0) return 0;
    return Math.round((indexProgress.processed / indexProgress.total) * 100);
  }

  function getProgressLabel(): string {
    if (!indexProgress) return '';
    const { processed, total, failed, status } = indexProgress;
    if (status === 'completed') return 'Up to date';
    if (status === 'paused') return 'Paused at ' + processed + ' of ' + total;
    if (status === 'failed') return 'Indexing failed';
    return processed + ' of ' + total + (failed > 0 ? '  ' + failed + ' errors' : '');
  }

  const isIndexing = indexProgress?.status === 'running';
  const isPaused = indexProgress?.status === 'paused';
  const isCompleted = indexProgress?.status === 'completed';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Library</Text>
        <TouchableOpacity onPress={onOpenSettings} style={styles.settingsButton}>
          <Text style={styles.settingsIcon}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {permissionState === 'unknown' && (
        <View style={styles.center}>
          <Text style={styles.headline}>Search what you remember</Text>
          <Text style={styles.body}>
            Memory Search reads your screenshots and indexes the text entirely
            on your device. Nothing is uploaded or shared.
          </Text>
          <View style={styles.pills}>
            <Text style={styles.pill}>On-device only</Text>
            <Text style={styles.pill}>No cloud</Text>
            <Text style={styles.pill}>No account</Text>
          </View>
          <TouchableOpacity style={styles.button} onPress={request}>
            <Text style={styles.buttonText}>Allow Access</Text>
          </TouchableOpacity>
        </View>
      )}

      {(permissionState === 'granted-full' || permissionState === 'granted-partial') && (
        <View style={styles.center}>
          {permissionState === 'granted-partial' && (
            <View style={styles.amberBanner}>
              <Text style={styles.amberText}>
                Limited access - only some images visible. Tap to grant full access.
              </Text>
              <TouchableOpacity onPress={openAppSettings}>
                <Text style={styles.amberLink}>Grant Full Access</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.statsContainer}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{screenshotCount ?? '-'}</Text>
              <Text style={styles.statLabel}>Found</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{dbCount ?? '-'}</Text>
              <Text style={styles.statLabel}>Saved</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{indexedCount}</Text>
              <Text style={styles.statLabel}>Indexed</Text>
            </View>
          </View>

          {scanStatus.length > 0 && (
            <Text style={styles.scanStatus}>{scanStatus}</Text>
          )}

          {scanError.length > 0 && (
            <Text style={styles.scanError}>{scanError}</Text>
          )}

          {scanning ? (
            <View style={styles.scanningContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={styles.scanningText}>Scanning...</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.button} onPress={scanNow}>
              <Text style={styles.buttonText}>Scan Now</Text>
            </TouchableOpacity>
          )}

          <View style={styles.indexContainer}>
            {indexProgress && (
              <>
                <View style={styles.progressBarBackground}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: (getProgressPercent() + '%') as any },
                      isCompleted && styles.progressBarComplete,
                    ]}
                  />
                </View>
                <Text style={styles.progressLabel}>{getProgressLabel()}</Text>
              </>
            )}

            <View style={styles.indexButtons}>
              {!isIndexing && !isPaused && (
                <TouchableOpacity style={styles.indexButton} onPress={startIndexing}>
                  <Text style={styles.indexButtonText}>
                    {isCompleted ? 'Reindex All' : 'Start Indexing'}
                  </Text>
                </TouchableOpacity>
              )}

              {isIndexing && (
                <TouchableOpacity style={styles.pauseButton} onPress={pauseIndexing}>
                  <Text style={styles.indexButtonText}>Pause</Text>
                </TouchableOpacity>
              )}

              {isPaused && (
                <TouchableOpacity style={styles.indexButton} onPress={startIndexing}>
                  <Text style={styles.indexButtonText}>Resume</Text>
                </TouchableOpacity>
              )}

              {isIndexing && (
                <ActivityIndicator
                  size="small"
                  color={theme.colors.primary}
                  style={styles.indexSpinner}
                />
              )}
            </View>
          </View>
        </View>
      )}

      {permissionState === 'denied' && (
        <View style={styles.center}>
          <Text style={styles.headline}>Permission needed</Text>
          <Text style={styles.body}>
            Memory Search needs access to your screenshots to index them.
          </Text>
          <TouchableOpacity style={styles.button} onPress={request}>
            <Text style={styles.buttonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      )}

      {permissionState === 'blocked' && (
        <View style={styles.center}>
          <Text style={styles.headline}>Permission blocked</Text>
          <Text style={styles.body}>
            Please open Settings and grant photo access to Memory Search.
          </Text>
          <TouchableOpacity style={styles.button} onPress={openAppSettings}>
            <Text style={styles.buttonText}>Open Settings</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.sm,
  },
  headerTitle: {
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  settingsButton: {
    padding: theme.spacing.sm,
  },
  settingsIcon: {
    fontSize: 22,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.md,
    minHeight: 400,
  },
  headline: {
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  body: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
    lineHeight: 20,
  },
  pills: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  pill: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.sm,
  },
  button: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.lg,
  },
  buttonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    width: '100%',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: theme.fontSize.xxl,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  statLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.divider,
    marginHorizontal: theme.spacing.sm,
  },
  scanStatus: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  scanError: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.error,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  scanningContainer: {
    alignItems: 'center',
    marginTop: theme.spacing.lg,
  },
  scanningText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.sm,
  },
  amberBanner: {
    backgroundColor: theme.colors.surface,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.amber,
    padding: theme.spacing.md,
    borderRadius: theme.radius.sm,
    marginBottom: theme.spacing.lg,
    width: '100%',
  },
  amberText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  amberLink: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  indexContainer: {
    width: '100%',
    marginTop: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: theme.spacing.sm,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 3,
  },
  progressBarComplete: {
    backgroundColor: theme.colors.success,
  },
  progressLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  indexButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  indexButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  pauseButton: {
    backgroundColor: theme.colors.surfaceVariant,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  indexButtonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  indexSpinner: {
    marginLeft: theme.spacing.sm,
  },
});