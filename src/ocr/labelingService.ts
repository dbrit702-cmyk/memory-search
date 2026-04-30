import ImageLabeling from '@react-native-ml-kit/image-labeling';
import BarcodeScanning, { BarcodeFormat } from '@react-native-ml-kit/barcode-scanning';
import { logger } from '../utils/logger';

export interface LabelResult {
  label: string;
  confidence: number;
}

export interface BarcodeResult {
  rawValue: string;
  format: string;
}

export interface LabelingResult {
  labels: LabelResult[];
  barcodes: BarcodeResult[];
  durationMs: number;
}

const STORE_THRESHOLD = 0.50;
const INDEX_THRESHOLD = 0.70;

function barcodeFormatToString(format: BarcodeFormat): string {
  const formats: Record<number, string> = {
    [BarcodeFormat.QR_CODE]: 'qr_code',
    [BarcodeFormat.EAN_13]: 'ean_13',
    [BarcodeFormat.EAN_8]: 'ean_8',
    [BarcodeFormat.CODE_128]: 'code_128',
    [BarcodeFormat.CODE_39]: 'code_39',
    [BarcodeFormat.CODE_93]: 'code_93',
    [BarcodeFormat.DATA_MATRIX]: 'data_matrix',
    [BarcodeFormat.PDF417]: 'pdf417',
    [BarcodeFormat.AZTEC]: 'aztec',
    [BarcodeFormat.UPC_A]: 'upc_a',
    [BarcodeFormat.UPC_E]: 'upc_e',
    [BarcodeFormat.ITF]: 'itf',
    [BarcodeFormat.CODABAR]: 'codabar',
  };
  return formats[format] ?? 'unknown';
}

export async function labelImage(fileUri: string): Promise<LabelingResult> {
  const start = Date.now();
  logger.log('labelingService: starting labeling on', fileUri.substring(0, 50));

  const labels: LabelResult[] = [];
  const barcodes: BarcodeResult[] = [];

  try {
    const labelResults = await ImageLabeling.label(fileUri);
    for (const item of labelResults) {
      if (item.confidence >= STORE_THRESHOLD) {
        labels.push({
          label: item.text.toLowerCase(),
          confidence: item.confidence,
        });
      }
    }
    logger.log('labelingService: found ' + labels.length + ' labels above threshold');
  } catch (e: any) {
    logger.error('labelingService: image labeling error:', e.message);
  }

  try {
    const barcodeResults = await BarcodeScanning.scan(fileUri);
    for (const item of barcodeResults) {
      if (item.value) {
        barcodes.push({
          rawValue: item.value,
          format: barcodeFormatToString(item.format),
        });
      }
    }
    if (barcodes.length > 0) {
      logger.log('labelingService: found ' + barcodes.length + ' barcodes/QR codes');
    }
  } catch (e: any) {
    logger.error('labelingService: barcode scanning error:', e.message);
  }

  const durationMs = Date.now() - start;
  logger.log('labelingService: done in ' + durationMs + 'ms');

  return { labels, barcodes, durationMs };
}

export function getIndexableLabels(labels: LabelResult[]): string[] {
  return labels
    .filter(l => l.confidence >= INDEX_THRESHOLD)
    .map(l => l.label);
}

export function buildDateText(createdAt: number): string {
  const date = new Date(createdAt);
  const year = date.getFullYear().toString();
  const monthName = date.toLocaleString('default', { month: 'long' }).toLowerCase();
  const monthShort = date.toLocaleString('default', { month: 'short' }).toLowerCase();
  const day = date.getDate().toString();
  const dayOfWeek = date.toLocaleString('default', { weekday: 'long' }).toLowerCase();
  return [year, monthName, monthShort, day, dayOfWeek].join(' ');
}