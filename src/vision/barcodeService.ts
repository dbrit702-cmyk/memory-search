export interface BarcodeResult {
  format: string;
  rawValue: string;
  displayValue: string;
}

export interface BarcodeDetectionResult {
  barcodes: BarcodeResult[];
  durationMs: number;
}

// STUB: Barcode detection will be implemented in Phase 6
// when we confirm which barcode package is compatible
export async function detectBarcodes(
  fileUri: string
): Promise<BarcodeDetectionResult> {
  console.log('[barcodeService] Barcode detection stubbed — Phase 6');
  return { barcodes: [], durationMs: 0 };
}

export function buildBarcodeText(barcodes: BarcodeResult[]): string {
  return barcodes.map((b) => b.rawValue).join(' ');
}