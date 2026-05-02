import TextRecognition from '@react-native-ml-kit/text-recognition';

export interface OcrResult {
  text: string;
  blockCount: number;
  hasText: boolean;
  durationMs: number;
  engine: string;
}

export type OcrErrorCode = 'INVALID_URI' | 'MODEL_NOT_READY' | 'UNKNOWN';

export class OcrError extends Error {
  code: OcrErrorCode;
  constructor(message: string, code: OcrErrorCode) {
    super(message);
    this.code = code;
    this.name = 'OcrError';
  }
}

// MANDATORY: Always call this before passing any URI to ML Kit.
// ML Kit text recognition wrapper has known issues with content:// URIs.
// Always normalize to file:// first.
// Confirmed on Samsung S25 Ultra (Android 15): localUri from getAssetInfoAsync
// returns file:// — no copy needed. content:// fallback kept for safety.
export async function toFileUri(uri: string): Promise<string> {
  if (uri.startsWith('file://')) {
    return uri;
  }
  // content:// URI — this should not happen on S25 Ultra but handle it
  // by throwing a clear error so we know if it ever does
  throw new OcrError(
    `Received content:// URI — must resolve to file:// before OCR. URI: ${uri.substring(0, 60)}`,
    'INVALID_URI'
  );
}

export async function recognizeText(uri: string): Promise<OcrResult> {
  const start = Date.now();

  let fileUri: string;
  try {
    fileUri = await toFileUri(uri);
  } catch (e) {
    if (e instanceof OcrError) throw e;
    throw new OcrError(`URI normalization failed: ${String(e)}`, 'INVALID_URI');
  }

  try {
    const result = await TextRecognition.recognize(fileUri);
    const durationMs = Date.now() - start;
    const text = result.text ?? '';

    return {
      text,
      blockCount: result.blocks?.length ?? 0,
      hasText: text.trim().length > 0,
      durationMs,
      engine: 'mlkit-v2',
    };
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    if (msg.includes('model') || msg.includes('Model')) {
      throw new OcrError(`ML Kit model not ready: ${msg}`, 'MODEL_NOT_READY');
    }
    throw new OcrError(`OCR failed: ${msg}`, 'UNKNOWN');
  }
}