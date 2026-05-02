export type MatchSource = 'text' | 'visual' | 'code' | 'date';

export interface MatchReason {
  source: MatchSource;
  snippet: string;
  chipLabel: string;
}

const MARK_OPEN = '<mark>';
const MARK_CLOSE = '</mark>';

function hasMatch(snippet: string | null | undefined): boolean {
  return typeof snippet === 'string' && snippet.includes(MARK_OPEN);
}

// Normalizes a snippet — collapses whitespace, removes line breaks
export function normalizeSnippet(snippet: string): string {
  return snippet
    .replace(/\r?\n|\r/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveMatchReason(
  ocrSnippet: string | null,
  labelsSnippet: string | null,
  barcodeSnippet: string | null,
  dateSnippet: string | null,
): MatchReason {
  if (hasMatch(ocrSnippet)) {
    return {
      source: 'text',
      snippet: normalizeSnippet(ocrSnippet!),
      chipLabel: 'Text match',
    };
  }
  if (hasMatch(labelsSnippet)) {
    return {
      source: 'visual',
      snippet: normalizeSnippet(labelsSnippet!),
      chipLabel: 'Visual match',
    };
  }
  if (hasMatch(barcodeSnippet)) {
    return {
      source: 'code',
      snippet: normalizeSnippet(barcodeSnippet!),
      chipLabel: 'Code match',
    };
  }
  if (hasMatch(dateSnippet)) {
    return {
      source: 'date',
      snippet: normalizeSnippet(dateSnippet!),
      chipLabel: 'Date match',
    };
  }

  // Fallback — return best available snippet
  const fallback =
    ocrSnippet ?? labelsSnippet ?? barcodeSnippet ?? dateSnippet ?? '';
  return {
    source: 'text',
    snippet: normalizeSnippet(fallback),
    chipLabel: 'Text match',
  };
}