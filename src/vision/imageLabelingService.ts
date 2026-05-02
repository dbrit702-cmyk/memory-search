import * as ImageLabelingModule from '@react-native-ml-kit/image-labeling';

export interface ImageLabel {
  text: string;
  confidence: number;
}

export interface ImageLabelingResult {
  labels: ImageLabel[];
  durationMs: number;
}

// Minimum confidence threshold for indexing
const INDEX_THRESHOLD = 0.70;

export async function labelImage(fileUri: string): Promise<ImageLabelingResult> {
  const start = Date.now();

  try {
    const mod = ImageLabelingModule as any;
    const labeler = mod.default;
    const raw = await labeler.label(fileUri);

    const labels: ImageLabel[] = (raw ?? []).map((l: any) => ({
      text: String(l.text ?? ''),
      confidence: Number(l.confidence ?? 0),
    }));

    return {
      labels,
      durationMs: Date.now() - start,
    };
  } catch (e: any) {
    console.warn('[imageLabelingService] Failed:', e?.message ?? e);
    return { labels: [], durationMs: Date.now() - start };
  }
}

// Returns only labels above the indexing threshold
export function filterIndexableLabels(labels: ImageLabel[]): ImageLabel[] {
  return labels.filter((l) => l.confidence >= INDEX_THRESHOLD);
}

// Builds a space-separated string of label text for FTS indexing
export function buildLabelsText(labels: ImageLabel[]): string {
  return filterIndexableLabels(labels)
    .map((l) => l.text)
    .join(' ');
}