/**
 * What the printed barcode holds. A tag like "SG-0002" is encoded as just "0002":
 * CODE128 packs digit pairs, so the bars come out about half as many and each
 * bar can be printed thick enough for a 203 DPI label printer. Tags that don't
 * end in digits are encoded whole.
 */
export function barcodeValue(tag: string): string {
  const m = /^\D*(\d{2,})$/.exec(tag.trim());
  return m ? m[1] : tag.trim();
}

/** a scanned value that is only digits: the short form printed by barcodeValue */
export function isShortCode(scanned: string): boolean {
  return /^\d{2,}$/.test(scanned.trim());
}

/**
 * One bar module, in mm. 0.25 mm is exactly 2 dots on a 203 DPI printer
 * (and 3 dots on 300 DPI), so every bar prints the same width.
 */
export const MODULE_MM = 0.25;
