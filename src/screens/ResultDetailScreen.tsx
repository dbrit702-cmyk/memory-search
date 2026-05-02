import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Clipboard,
  ToastAndroid,
} from 'react-native';
import { Image } from 'expo-image';
import { colors } from '../theme/colors';
import { MatchReason } from '../search/matchReason';
import { getDb } from '../db/database';

interface Props {
  assetDbId: number;
  uri: string;
  createdAt: number;
  matchReason: MatchReason;
  onClose: () => void;
}

interface DetailData {
  ocrText: string | null;
  labels: string[];
  barcodes: { format: string; value: string }[];
}

const { width } = Dimensions.get('window');

function chipColor(source: MatchReason['source']): string {
  switch (source) {
    case 'text': return colors.primary;
    case 'visual': return '#9C27B0';
    case 'code': return '#FF6F00';
    case 'date': return '#00897B';
    default: return colors.textHint;
  }
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toast(msg: string): void {
  ToastAndroid.show(msg, ToastAndroid.SHORT);
}

export default function ResultDetailScreen({
  assetDbId,
  uri,
  createdAt,
  matchReason,
  onClose,
}: Props) {
  const [detail, setDetail] = useState<DetailData | null>(null);

  useEffect(() => {
    const load = async () => {
      const db = getDb();

      const ocrResult = await db.execute(
        'SELECT text FROM ocr_results WHERE asset_id = ?',
        [assetDbId]
      );
      const ocrText =
        ocrResult.rows.length > 0 ? (ocrResult.rows[0].text as string) : null;

      const labelsResult = await db.execute(
        `SELECT label FROM image_labels
         WHERE asset_id = ? AND confidence >= 0.70
         ORDER BY confidence DESC`,
        [assetDbId]
      );
      const labels = labelsResult.rows.map((r) => r.label as string);

      const barcodesResult = await db.execute(
        'SELECT format, raw_value FROM barcode_results WHERE asset_id = ?',
        [assetDbId]
      );
      const barcodes = barcodesResult.rows.map((r) => ({
        format: r.format as string,
        value: r.raw_value as string,
      }));

      setDetail({ ocrText, labels, barcodes });
    };

    load().catch(console.error);
  }, [assetDbId]);

  const handleCopyText = () => {
    if (!detail?.ocrText) return;
    Clipboard.setString(detail.ocrText);
    toast('Text copied');
  };

  const handleCopyCode = (value: string) => {
    Clipboard.setString(value);
    toast('Code copied');
  };

  return (
    <View style={styles.overlay}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* Screenshot */}
          <Image
            source={{ uri }}
            style={styles.screenshot}
            contentFit="contain"
          />

          {/* Match chip + date */}
          <View style={styles.meta}>
            <View
              style={[
                styles.chip,
                { backgroundColor: chipColor(matchReason.source) },
              ]}
            >
              <Text style={styles.chipText}>{matchReason.chipLabel}</Text>
            </View>
            <Text style={styles.date}>{formatDate(createdAt)}</Text>
          </View>

          {/* OCR Text section */}
          {detail?.ocrText ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionLabel}>Text found in screenshot</Text>
                <TouchableOpacity
                  onPress={handleCopyText}
                  style={styles.copyButton}
                >
                  <Text style={styles.copyButtonText}>Copy Text</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.ocrText}>{detail.ocrText}</Text>
            </View>
          ) : null}

          {/* Visual Labels section */}
          {detail?.labels && detail.labels.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Visual labels</Text>
              <View style={styles.labelsWrap}>
                {detail.labels.map((l, i) => (
                  <View key={i} style={styles.labelChip}>
                    <Text style={styles.labelChipText}>{l}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Barcodes section */}
          {detail?.barcodes && detail.barcodes.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>QR / Barcode</Text>
              {detail.barcodes.map((b, i) => (
                <View key={i} style={styles.barcodeCard}>
                  <View style={styles.barcodeRow}>
                    <Text style={styles.barcodeFormat}>{b.format}</Text>
                    <Text style={styles.barcodeValue} numberOfLines={2}>
                      {b.value}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleCopyCode(b.value)}
                    style={styles.copyButton}
                  >
                    <Text style={styles.copyButtonText}>Copy Code</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ) : null}

          {/* No data state */}
          {detail &&
            !detail.ocrText &&
            detail.labels.length === 0 &&
            detail.barcodes.length === 0 && (
              <View style={styles.section}>
                <Text style={styles.emptyText}>
                  No text, labels, or codes were found in this screenshot.
                </Text>
              </View>
            )}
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
    backgroundColor: 'rgba(0,0,0,0.97)',
    zIndex: 999,
  },
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 12,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: colors.textPrimary, fontSize: 16 },
  content: { padding: 16, paddingBottom: 48 },
  screenshot: {
    width: width - 32,
    height: (width - 32) * 1.8,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  date: { fontSize: 13, color: colors.textSecondary },
  section: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 11,
    color: colors.textHint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  copyButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.surfaceVariant,
    borderRadius: 16,
  },
  copyButtonText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
  },
  ocrText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  labelsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  labelChip: {
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  labelChipText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  barcodeCard: {
    marginBottom: 8,
  },
  barcodeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  barcodeFormat: {
    fontSize: 11,
    color: colors.textHint,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  barcodeValue: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textHint,
    textAlign: 'center',
    lineHeight: 20,
  },
});