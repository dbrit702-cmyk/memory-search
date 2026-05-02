import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { colors } from '../theme/colors';
import { usePermissions } from '../hooks/usePermissions';
import { getDb } from '../db/database';
import { countOcrResults } from '../db/repositories/ocrResultsRepo';
import { getLatestIndexRun } from '../db/repositories/indexRunsRepo';

interface Props {
  onClose: () => void;
}

function permissionLabel(status: string): string {
  switch (status) {
    case 'granted_full': return 'Full access';
    case 'granted_partial': return 'Limited access';
    case 'denied': return 'Denied';
    case 'permanently_denied': return 'Permanently denied';
    default: return 'Not granted';
  }
}

function permissionColor(status: string): string {
  switch (status) {
    case 'granted_full': return colors.success;
    case 'granted_partial': return colors.warning;
    default: return colors.error;
  }
}

export default function SettingsScreen({ onClose }: Props) {
  const { status } = usePermissions();
  const [indexedCount, setIndexedCount] = useState<number | null>(null);
  const [lastIndexed, setLastIndexed] = useState<string | null>(null);

  useEffect(() => {
    countOcrResults().then(setIndexedCount);
    getLatestIndexRun().then((run) => {
      if (run) {
        const date = new Date();
        setLastIndexed(
          date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        );
      }
    });
  }, []);

  const handleClearIndex = useCallback(() => {
    Alert.alert(
      'Clear Search Index',
      'This will permanently delete all indexed search data. Your screenshots will not be affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Index',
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
            setIndexedCount(0);
            Alert.alert('Done', 'Search index cleared.');
          },
        },
      ]
    );
  }, []);

  return (
    <View style={styles.overlay}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>

          {/* INDEX section */}
          <Text style={styles.sectionLabel}>Index</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Total indexed</Text>
              <Text style={styles.rowValue}>
                {indexedCount === null ? '—' : indexedCount.toLocaleString()}
              </Text>
            </View>
            {lastIndexed && (
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Last indexed</Text>
                <Text style={styles.rowValue}>{lastIndexed}</Text>
              </View>
            )}
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Source</Text>
              <Text style={styles.rowValue}>Screenshots</Text>
            </View>
          </View>

          {/* ACTIONS section */}
          <Text style={styles.sectionLabel}>Actions</Text>
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.actionRow}
              onPress={handleClearIndex}
            >
              <Text style={styles.actionDanger}>Clear search index</Text>
            </TouchableOpacity>
          </View>

          {/* PRIVACY section */}
          <Text style={styles.sectionLabel}>Privacy</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Photo access</Text>
              <Text
                style={[
                  styles.rowValue,
                  { color: permissionColor(status) },
                ]}
              >
                {permissionLabel(status)}
              </Text>
            </View>
            {(status === 'denied' || status === 'permanently_denied') && (
              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => Linking.openSettings()}
              >
                <Text style={styles.actionPrimary}>Open Settings →</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.privacyCard}>
            <Text style={styles.privacyText}>
              All processing happens on this device. Your screenshots and
              extracted search data are never uploaded, shared, or accessible
              outside this app.
            </Text>
          </View>

     {/* ABOUT section */}
<Text style={styles.sectionLabel}>About</Text>
<View style={styles.card}>
  <View style={styles.row}>
    <Text style={styles.rowLabel}>Version</Text>
    <Text style={styles.rowValue}>1.0.0</Text>
  </View>
  <TouchableOpacity
    style={styles.actionRow}
    onPress={() => Linking.openURL('https://dbrit702-cmyk.github.io/memory-search-privacy/')}
  >
    <Text style={styles.actionPrimary}>Privacy Policy →</Text>
  </TouchableOpacity>
</View>

        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
    zIndex: 999,
  },
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 56,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  content: {
    padding: 24,
    paddingBottom: 48,
  },
  sectionLabel: {
    fontSize: 11,
    color: colors.textHint,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 24,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowLabel: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  rowValue: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  actionRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  actionDanger: {
    fontSize: 14,
    color: colors.error,
  },
  actionPrimary: {
    fontSize: 14,
    color: colors.primary,
  },
  privacyCard: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  privacyText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});