import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from './theme';
import { usePermissions } from '../permissions/usePermissions';
import { countAll } from '../db/repositories/mediaAssetsRepo';
import { countIndexed } from '../db/repositories/ocrResultsRepo';
import { getLatestRun } from '../db/repositories/indexRunsRepo';
import * as indexCoordinator from '../indexer/indexCoordinator';
import { getDatabase } from '../db/database';

const PRIVACY_POLICY_URL = 'https://dbrit702-cmyk.github.io/memory-search/privacy-policy';

interface Props {
  onClose: () => void;
}

export default function SettingsScreen({ onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { permissionState, openAppSettings } = usePermissions();
  const [stats, setStats] = React.useState({
    total: 0,
    indexed: 0,
    lastRun: null as string | null,
  });

  React.useEffect(() => {
    refreshStats();
  }, []);

  function refreshStats() {
    const total = countAll();
    const indexed = countIndexed();
    const latestRun = getLatestRun();
    const lastRun = latestRun?.completed_at
      ? new Date(latestRun.completed_at).toLocaleString()
      : null;
    setStats({ total, indexed, lastRun });
  }

  function confirmReindex() {
    Alert.alert(
      'Reindex Everything',
      'This will re-scan all screenshots with OCR and image labeling. It may take several minutes.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reindex',
          style: 'destructive',
          onPress: () => {
            indexCoordinator.clear();
            indexCoordinator.start();
            onClose();
          },
        },
      ]
    );
  }

  function confirmClearIndex() {
    Alert.alert(
      'Clear Search Index',
      'This will delete all indexed text and labels. Your screenshots will not be deleted. You will need to reindex to search again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Index',
          style: 'destructive',
          onPress: () => {
            const db = getDatabase();
            db.executeSync('DELETE FROM ocr_results');
            db.executeSync('DELETE FROM ocr_text_fts');
            db.executeSync('DELETE FROM image_labels');
            db.executeSync('DELETE FROM asset_search_fts');
            db.executeSync('DELETE FROM index_jobs');
            db.executeSync('DELETE FROM index_runs');
            indexCoordinator.clear();
            refreshStats();
          },
        },
      ]
    );
  }

  const permissionLabel =
    permissionState === 'granted-full'
      ? 'Full access'
      : permissionState === 'granted-partial'
      ? 'Limited access'
      : 'Not granted';

  const permissionColor =
    permissionState === 'granted-full'
      ? theme.colors.success
      : permissionState === 'granted-partial'
      ? theme.colors.amber
      : theme.colors.error;

  const indexPercent = stats.total > 0
    ? Math.round((stats.indexed / stats.total) * 100)
    : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + theme.spacing.md, paddingBottom: insets.bottom + theme.spacing.xl }
      ]}
      showsVerticalScrollIndicator={false}>

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
        <TouchableOpacity style={styles.doneButton} onPress={onClose}>
          <Text style={styles.doneButtonText}>Done</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.indexSummaryCard}>
        <View style={styles.indexSummaryHeader}>
          <Text style={styles.indexSummaryTitle}>Index Status</Text>
          <Text style={styles.indexSummaryPercent}>{indexPercent}%</Text>
        </View>
        <View style={styles.progressBarBackground}>
          <View
            style={[
              styles.progressBarFill,
              { width: (indexPercent + '%') as any },
              indexPercent === 100 && styles.progressBarComplete,
            ]}
          />
        </View>
        <View style={styles.indexSummaryStats}>
          <Text style={styles.indexSummaryStatText}>
            {stats.indexed.toLocaleString()} of {stats.total.toLocaleString()} indexed
          </Text>
          {stats.lastRun && (
            <Text style={styles.indexSummaryStatText}>
              Last run: {stats.lastRun}
            </Text>
          )}
        </View>
      </View>

      <Text style={styles.sectionLabel}>PERMISSIONS</Text>
      <View style={styles.sectionCard}>
        <TouchableOpacity style={styles.row} onPress={openAppSettings}>
          <View style={styles.rowLeft}>
            <Text style={styles.rowIcon}>📸</Text>
            <View>
              <Text style={styles.rowTitle}>Photo Access</Text>
              <Text style={[styles.rowSubtitle, { color: permissionColor }]}>
                {permissionLabel}
              </Text>
            </View>
          </View>
          <Text style={styles.rowArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionLabel}>INDEX ACTIONS</Text>
      <View style={styles.sectionCard}>
        <TouchableOpacity style={styles.row} onPress={confirmReindex}>
          <View style={styles.rowLeft}>
            <Text style={styles.rowIcon}>🔄</Text>
            <View>
              <Text style={styles.rowTitle}>Reindex Everything</Text>
              <Text style={styles.rowSubtitle}>Re-scan all screenshots</Text>
            </View>
          </View>
          <Text style={styles.rowArrow}>›</Text>
        </TouchableOpacity>
        <View style={styles.rowDivider} />
        <TouchableOpacity style={styles.row} onPress={confirmClearIndex}>
          <View style={styles.rowLeft}>
            <Text style={styles.rowIcon}>🗑️</Text>
            <View>
              <Text style={[styles.rowTitle, styles.rowTitleDestructive]}>Clear Search Index</Text>
              <Text style={styles.rowSubtitle}>Deletes indexed text, not screenshots</Text>
            </View>
          </View>
          <Text style={styles.rowArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionLabel}>ABOUT</Text>
      <View style={styles.sectionCard}>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Text style={styles.rowIcon}>📱</Text>
            <Text style={styles.rowTitle}>Version</Text>
          </View>
          <Text style={styles.rowValue}>1.0.0</Text>
        </View>
        <View style={styles.rowDivider} />
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Text style={styles.rowIcon}>🔍</Text>
            <Text style={styles.rowTitle}>Source</Text>
          </View>
          <Text style={styles.rowValue}>Screenshots only</Text>
        </View>
        <View style={styles.rowDivider} />
        <TouchableOpacity
          style={styles.row}
          onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}>
          <View style={styles.rowLeft}>
            <Text style={styles.rowIcon}>🔒</Text>
            <Text style={styles.rowTitle}>Privacy Policy</Text>
          </View>
          <Text style={styles.rowArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.privacyCard}>
        <Text style={styles.privacyTitle}>Privacy First</Text>
        <Text style={styles.privacyBody}>
          Memory Search processes everything on this device. Your screenshots, extracted text,
          and image labels are never uploaded, shared, or accessible outside this app.
          No account. No cloud. No tracking.
        </Text>
      </View>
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
    gap: theme.spacing.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: theme.spacing.md,
  },
  headerTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.heavy,
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  doneButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  doneButtonText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  indexSummaryCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  indexSummaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  indexSummaryTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  indexSummaryPercent: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.heavy,
    color: theme.colors.primary,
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
  indexSummaryStats: {
    gap: 2,
  },
  indexSummaryStatText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
  },
  sectionLabel: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textHint,
    letterSpacing: 1,
    paddingHorizontal: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
  },
  sectionCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    flex: 1,
  },
  rowIcon: {
    fontSize: 20,
    width: 28,
    textAlign: 'center',
  },
  rowTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },
  rowTitleDestructive: {
    color: theme.colors.error,
  },
  rowSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    marginTop: 1,
  },
  rowValue: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  rowArrow: {
    fontSize: theme.fontSize.xl,
    color: theme.colors.textHint,
  },
  rowDivider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginLeft: theme.spacing.md + 28 + theme.spacing.md,
  },
  privacyCard: {
    backgroundColor: theme.colors.primaryGlow,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  privacyTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primary,
  },
  privacyBody: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 22,
  },
});