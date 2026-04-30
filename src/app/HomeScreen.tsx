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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const insets = useSafeAreaInsets();
  const { permissionState, request, openAppSettings } = usePermissions();
  const [screenshotCount, setScreenshotCount] = React.useState<number | null>(null);
  const [dbCount, setDbCount] = React.useState<number | null>(null);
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
        setScanStatus('Scan paused');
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
    setScanStatus('Scanning...');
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
          setScanError('Permission revoked during scan.');
          setScanning(false);
          refreshDbCounts();
          return;
        }

        const { assets, nextCursor } = await screenshotSource.listAssets(cursor);

        if (assets.length === 0 && !cursor) {
          setScanStatus('No screenshots found.');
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
        }
        cursor = nextCursor;
      } while (cursor);

      markMissingAsDeleted(seenAssetIds);
      refreshDbCounts();
      setScanStatus('Found ' + total + ' screenshots.');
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
    if (status === 'completed') return 'Index up to date';
    if (status === 'paused') return 'Paused — ' + processed + ' of ' + total;
    if (status === 'failed') return 'Indexing failed';
    return processed + ' of ' + total + ' indexed' + (failed > 0 ? ' (' + failed + ' errors)' : '');
  }

  const isIndexing = indexProgress?.status === 'running';
  const isPaused = indexProgress?.status === 'paused';
  const isCompleted = indexProgress?.status === 'completed';
  const indexPercent = getProgressPercent();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + theme.spacing.sm }]}
      showsVerticalScrollIndicator={false}>

      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Library</Text>
          <Text style={styles.headerSubtitle}>Your screenshot index</Text>
        </View>
        <TouchableOpacity onPress={onOpenSettings} style={styles.settingsButton}>
          <Text style={styles.settingsIcon}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {permissionState === 'unknown' && (
        <View style={styles.permissionCard}>
          <View style={styles.permissionIconContainer}>
            <Text style={styles.permissionIcon}>📸</Text>
          </View>
          <Text style={styles.permissionTitle}>Allow screenshot access</Text>
          <Text style={styles.permissionBody}>
            Memory Search needs access to your screenshots to build a searchable index on your device.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={request}>
            <Text style={styles.primaryButtonText}>Allow Access</Text>
          </TouchableOpacity>
        </View>
      )}

      {(permissionState === 'granted-full' || permissionState === 'granted-partial') && (
        <>
          {permissionState === 'granted-partial' && (
            <View style={styles.amberBanner}>
              <Text style={styles.amberIcon}>⚠️</Text>
              <View style={styles.amberContent}>
                <Text style={styles.amberTitle}>Limited access</Text>
                <Text style={styles.amberBody}>Only some images are visible.</Text>
              </View>
              <TouchableOpacity onPress={openAppSettings} style={styles.amberButton}>
                <Text style={styles.amberButtonText}>Fix</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{screenshotCount?.toLocaleString() ?? '—'}</Text>
              <Text style={styles.statLabel}>Screenshots</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{dbCount?.toLocaleString() ?? '—'}</Text>
              <Text style={styles.statLabel}>Saved</Text>
            </View>
            <View style={[styles.statCard, styles.statCardAccent]}>
              <Text style={[styles.statNumber, styles.statNumberAccent]}>
                {indexedCount.toLocaleString()}
              </Text>
              <Text style={[styles.statLabel, styles.statLabelAccent]}>Indexed</Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Screenshot Index</Text>
              {isCompleted && (
                <View style={styles.upToDateBadge}>
                  <Text style={styles.upToDateText}>Up to date</Text>
                </View>
              )}
            </View>

            {indexProgress && (
              <View style={styles.progressSection}>
                <View style={styles.progressBarBackground}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: (indexPercent + '%') as any },
                      isCompleted && styles.progressBarComplete,
                    ]}
                  />
                </View>
                <Text style={styles.progressLabel}>{getProgressLabel()}</Text>
              </View>
            )}

            <View style={styles.indexActions}>
              {!isIndexing && !isPaused && (
                <TouchableOpacity style={styles.primaryButton} onPress={startIndexing}>
                  <Text style={styles.primaryButtonText}>
                    {isCompleted ? 'Reindex All' : 'Start Indexing'}
                  </Text>
                </TouchableOpacity>
              )}

              {isIndexing && (
                <View style={styles.indexingRow}>
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                  <Text style={styles.indexingText}>Indexing screenshots...</Text>
                  <TouchableOpacity style={styles.pauseButton} onPress={pauseIndexing}>
                    <Text style={styles.pauseButtonText}>Pause</Text>
                  </TouchableOpacity>
                </View>
              )}

              {isPaused && (
                <TouchableOpacity style={styles.primaryButton} onPress={startIndexing}>
                  <Text style={styles.primaryButtonText}>Resume Indexing</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Screenshot Library</Text>
            </View>

            {scanStatus.length > 0 && (
              <Text style={styles.scanStatus}>{scanStatus}</Text>
            )}
            {scanError.length > 0 && (
              <Text style={styles.scanError}>{scanError}</Text>
            )}

            {scanning ? (
              <View style={styles.indexingRow}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
                <Text style={styles.indexingText}>Scanning for screenshots...</Text>
              </View>
            ) : (
              <TouchableOpacity style={styles.secondaryButton} onPress={scanNow}>
                <Text style={styles.secondaryButtonText}>Scan for New Screenshots</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.privacyCard}>
            <Text style={styles.privacyText}>
              🔒  All processing is on-device. Your screenshots are never uploaded or shared.
            </Text>
          </View>
        </>
      )}

      {permissionState === 'denied' && (
        <View style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Permission needed</Text>
          <Text style={styles.permissionBody}>
            Memory Search needs access to your screenshots to index them.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={request}>
            <Text style={styles.primaryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      )}

      {permissionState === 'blocked' && (
        <View style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Permission blocked</Text>
          <Text style={styles.permissionBody}>
            Please open Settings and grant photo access to Memory Search.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={openAppSettings}>
            <Text style={styles.primaryButtonText}>Open Settings</Text>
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
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: theme.spacing.sm,
  },
  headerTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.heavy,
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textHint,
    marginTop: 2,
  },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  settingsIcon: {
    fontSize: 18,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  statCardAccent: {
    backgroundColor: theme.colors.primaryGlow,
    borderColor: theme.colors.primary,
  },
  statNumber: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.heavy,
    color: theme.colors.textPrimary,
  },
  statNumberAccent: {
    color: theme.colors.primary,
  },
  statLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    marginTop: 2,
  },
  statLabelAccent: {
    color: theme.colors.primaryLight,
  },
  sectionCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  upToDateBadge: {
    backgroundColor: theme.colors.successDim,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
  },
  upToDateText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.success,
    fontWeight: theme.fontWeight.semibold,
  },
  progressSection: {
    gap: theme.spacing.xs,
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 2,
  },
  progressBarComplete: {
    backgroundColor: theme.colors.success,
  },
  progressLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
  },
  indexActions: {
    gap: theme.spacing.sm,
  },
  indexingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  indexingText: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    ...theme.shadow.primary,
  },
  primaryButtonText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  secondaryButton: {
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  secondaryButtonText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
  pauseButton: {
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  pauseButtonText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  scanStatus: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  scanError: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.error,
  },
  permissionCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing.md,
    marginTop: theme.spacing.xl,
  },
  permissionIconContainer: {
    width: 64,
    height: 64,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionIcon: {
    fontSize: 28,
  },
  permissionTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  permissionBody: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  amberBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.amberDim,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.amber,
    gap: theme.spacing.sm,
  },
  amberIcon: {
    fontSize: 18,
  },
  amberContent: {
    flex: 1,
  },
  amberTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.amber,
  },
  amberBody: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
  },
  amberButton: {
    backgroundColor: theme.colors.amber,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  amberButtonText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textInverse,
  },
  privacyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  privacyText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    textAlign: 'center',
    lineHeight: 18,
  },
});