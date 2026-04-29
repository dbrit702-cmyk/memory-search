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
  findByAssetId,
} from '../db/repositories/mediaAssetsRepo';
import { checkPermission } from '../permissions/permissionsService';
import { toFileUri, recognizeText } from '../ocr/ocrService';
import { upsertOcrResult, countIndexed } from '../db/repositories/ocrResultsRepo';

export default function HomeScreen() {
  const { permissionState, request, openAppSettings } = usePermissions();
  const [screenshotCount, setScreenshotCount] = React.useState<number | null>(null);
  const [dbCount, setDbCount] = React.useState<number | null>(null);
  const [deletedCount, setDeletedCount] = React.useState<number | null>(null);
  const [indexedCount, setIndexedCount] = React.useState<number>(0);
  const [scanning, setScanning] = React.useState(false);
  const [indexing, setIndexing] = React.useState(false);
  const [scanStatus, setScanStatus] = React.useState('');
  const [scanError, setScanError] = React.useState('');
  const [indexStatus, setIndexStatus] = React.useState('');
  const scanCancelledRef = React.useRef(false);

  React.useEffect(() => {
    const db = getDatabase();
    initializeDatabase(db);
    refreshDbCounts();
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
    if (state === 'background' && scanning) {
      scanCancelledRef.current = true;
      setScanStatus('Scan paused - app went to background');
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

  async function indexTen() {
    setIndexStatus('');
    setIndexing(true);
    let indexed = 0;
    let errors = 0;

    try {
      const { assets } = await screenshotSource.listAssets();
      const toIndex = assets.slice(0, 10);

      for (const asset of toIndex) {
        try {
          setIndexStatus('Indexing ' + (indexed + 1) + ' of ' + toIndex.length + '...');

          const row = findByAssetId(asset.id);
          if (!row) {
            upsertAsset(asset);
          }

          const freshRow = findByAssetId(asset.id);
          if (!freshRow) {
            errors++;
            continue;
          }

          const fileUri = await toFileUri(asset.uri, asset.id);
          const result = await recognizeText(fileUri);
          upsertOcrResult(
            freshRow.id,
            result.text,
            result.hasText,
            result.wordCount,
            result.durationMs
          );
          indexed++;

          await new Promise(r => setTimeout(r, 0));
        } catch (e: any) {
          errors++;
        }
      }

      refreshDbCounts();
      setIndexStatus(
        'Done! ' + indexed + ' indexed' +
        (errors > 0 ? ', ' + errors + ' errors' : '') +
        '. Go to Search tab to test.'
      );
    } catch (e: any) {
      setIndexStatus('Index failed: ' + e.message);
    } finally {
      setIndexing(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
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

          {indexStatus.length > 0 && (
            <Text style={styles.scanStatus}>{indexStatus}</Text>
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

          {indexing ? (
            <View style={styles.scanningContainer}>
              <ActivityIndicator size="small" color={theme.colors.textSecondary} />
              <Text style={styles.scanningText}>{indexStatus}</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.devButton} onPress={indexTen}>
              <Text style={styles.devButtonText}>Index 10 Screenshots</Text>
            </TouchableOpacity>
          )}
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
  devButton: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.textHint,
  },
  devButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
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
});