import { findSegment } from "./segments";

/**
 * Auto tag numbers: letters by segment (set in Settings), numbers from one shared counter.
 * The barcode carries only the digits, so two segments must never share a number
 * (S-0012 then M-0013, never S-0001 and M-0001).
 */
export const tagPrefixFor = (type: string, fallback = "SG-") => findSegment(type)?.tag || fallback;

export function typeTag(type: string, n: number, fallback?: string): string {
  return `${tagPrefixFor(type, fallback)}${String(n).padStart(4, "0")}`;
}
