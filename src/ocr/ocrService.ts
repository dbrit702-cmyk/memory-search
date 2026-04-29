import TextRecognition from '@react-native-ml-kit/text-recognition';
import ExpoFileSystem, { Paths, File } from 'expo-file-system';
import { logger } from '../utils/logger';

export interface OCRResult {
  text: string;
  blockCount: number;
  wordCount: number;
  durationMs: number;
  hasText: boolean;
}

export async function toFileUri(uri: string, assetId: string): Promise<string> {
  if (uri.startsWith('file://')) {
    logger.log('toFileUri: already file://, no copy needed');
    return uri;
  }
  logger.log('toFileUri: copying content:// to cache');
  const filename = uri.split('/').pop() ?? 'asset_' + assetId;
  const dest = new File(Paths.cache, filename);
  await ExpoFileSystem.downloadAsync(uri, dest.uri);
  logger.log('toFileUri: copied to', dest.uri);
  return dest.uri;
}

export async function recognizeText(uri: string): Promise<OCRResult> {
  const start = Date.now();
  logger.log('recognizeText: starting OCR on', uri.substring(0, 50));

  const result = await TextRecognition.recognize(uri);

  const durationMs = Date.now() - start;
  const text = result.text ?? '';
  const blockCount = result.blocks?.length ?? 0;
  const wordCount = text.split(/\s+/).filter(w => w.length > 0).length;
  const hasText = text.trim().length > 0;

  logger.log('recognizeText: done in', durationMs + 'ms');
  logger.log('recognizeText: blocks=' + blockCount + ' words=' + wordCount + ' hasText=' + hasText);

  if (hasText) {
    logger.log('recognizeText: sample text:', text.substring(0, 100));
  } else {
    logger.log('recognizeText: no text found in image');
  }

  return { text, blockCount, wordCount, durationMs, hasText };
}