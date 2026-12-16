/**
 * Auto tag numbers: letters by type, numbers from one shared counter.
 * The barcode carries only the digits, so two types must never share a number
 * (S-0012 then M-0013, never S-0001 and M-0001).
 */
export const TYPE_TAG_PREFIX: Record<string, string> = {
  "925": "S-",
  mrp: "M-",
  gifting: "G-",
  jhewar: "J-",
  murti: "MT-",
  bartan: "B-",
  gold: "GF-",
  coin: "C-",
};

export const tagPrefixFor = (type: string, fallback = "SG-") => TYPE_TAG_PREFIX[type] ?? fallback;

export function typeTag(type: string, n: number, fallback?: string): string {
  return `${tagPrefixFor(type, fallback)}${String(n).padStart(4, "0")}`;
}
