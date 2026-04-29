import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { theme } from './theme';
import { usePermissions } from '../permissions/usePermissions';
import { countAll, countDeleted } from '../db/repositories/mediaAssetsRepo';
import { countIndexed } from '../db/repositories/ocrResultsRepo';
import { getLatestRun } from '../db/repositories/indexRunsRepo';
import * as indexCoordinator from '../indexer/indexCoordinator';
import { getDatabase } from '../db/database';

interface Props {
  onClose: () => void;
}

export default function SettingsScreen({ onClose }: Props) {
  const { permissionState, openAppSettings } = usePermissions();
  const [stats, setStats] = React.useState({
    total: 0,
    indexed: 0,
    deleted: 0,
    lastRun: null as string | null,
  });

  React.useEffect(() => {
    refreshStats();
  }, []);

  function refreshStats() {
    const total = countAll();
    const indexed = countIndexed();
    const deleted = countDeleted();
    const latestRun = getLatestRun();
    const lastRun = latestRun?.completed_at
      ? new Date(latestRun.completed_at).toLocaleString()
      : null;
    setStats({ total, indexed, deleted, lastRun });
  }

  function confirmReindex() {
    Alert.alert(
      'Reindex Everything',
      'This will re-OCR all screenshots. It may take several minutes. Continue?',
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
      'This will delete all indexed text. Your screenshots will not be deleted. You will need to reindex to search again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            const db = getDatabase();
            db.executeSync('DELETE FROM ocr_results');
            db.executeSync('DELETE FROM ocr_text_fts');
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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
        <TouchableOpacity onPress={onClose}>
          <Text style={styles.closeButton}>Done</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionHeader}>INDEX</Text>
      <View style={styles.section}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Total indexed</Text>
          <Text style={styles.rowValue}>{stats.indexed}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Last indexed</Text>
          <Text style={styles.rowValue}>{stats.lastRun ?? 'Never'}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Source</Text>
          <Text style={styles.rowValue}>Screenshots</Text>
        </View>
      </View>

      <Text style={styles.sectionHeader}>ACTIONS</Text>
      <View style={styles.section}>
        <TouchableOpacity style={styles.row} onPress={confirmReindex}>
          <Text style={styles.rowLabel}>Reindex everything</Text>
          <Text style={styles.rowArrow}>›</Text>
        </TouchableOpacity>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.row} onPress={confirmClearIndex}>
          <Text style={styles.rowLabelDestructive}>Clear search index</Text>
          <Text style={styles.rowArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionHeader}>PRIVACY</Text>
      <View style={styles.section}>
        <TouchableOpacity style={styles.row} onPress={openAppSettings}>
          <Text style={styles.rowLabel}>Permissions</Text>
          <Text style={[styles.rowValue, { color: permissionColor }]}>
            {permissionLabel}
          </Text>
        </TouchableOpacity>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.rowLabel}>About</Text>
          <Text style={styles.rowValue}>Version 1.0.0</Text>
        </View>
      </View>

      <View style={styles.privacyStatement}>
        <Text style={styles.privacyText}>
          All processing happens on this device. Your screenshots are never
          uploaded, shared, or accessible outside this app.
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
    paddingBottom: theme.spacing.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    paddingTop: theme.spacing.xl,
  },
  headerTitle: {
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  closeButton: {
    fontSize: theme.fontSize.md,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  sectionHeader: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    fontWeight: '600',
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.xs,
    letterSpacing: 0.5,
  },
  section: {
    backgroundColor: theme.colors.surface,
    marginHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    height: 56,
  },
  rowLabel: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
  },
  rowLabelDestructive: {
    fontSize: theme.fontSize.md,
    color: theme.colors.error,
  },
  rowValue: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  rowArrow: {
    fontSize: theme.fontSize.xl,
    color: theme.colors.textHint,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginLeft: theme.spacing.md,
  },
  privacyStatement: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    margin: theme.spacing.md,
    marginTop: theme.spacing.lg,
    padding: theme.spacing.md,
  },
  privacyText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});