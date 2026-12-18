/**
 * The shop's segments and purity choices. They live in the database and are edited
 * from Settings; this module holds the current lists so pricing code (used on both
 * the server and the screen) can look a segment up by its id.
 *
 *  - server: loadRegistry() fills it at the start of every request (see server/auth.ts)
 *  - screen: <RegistryProvider> fills it from what the server sent
 * Until then the defaults below are used (also by the tests).
 */

/**
 *  - weight: (bhav + making per gram) × weight
 *  - mrp:    a fixed price per piece (the MRP on the tag)
 *  - either: chosen per item when it is added (like 999 Murti)
 *  - amount: typed on the bill, never in stock (repairing, other)
 */
export type PriceMode = "weight" | "mrp" | "either" | "amount";
export const PRICE_MODES: PriceMode[] = ["weight", "mrp", "either", "amount"];

export type Segment = {
  /** stable id stored on stock and bill lines; never changes after it is made */
  id: string;
  en: string;
  hi: string;
  price: PriceMode;
  /** letters before the tag number, e.g. "S-" */
  tag: string;
  /** false: tags of this segment print without a barcode / QR (Zewar) */
  barcode: boolean;
  /** hidden segments are kept for old stock and bills but not offered for new ones */
  active: boolean;
  sort: number;
};

export type PurityOption = { value: number; label: string };

/** the lists the shop started with (Dec 2026); the database is seeded with the same */
export const DEFAULT_SEGMENTS: Segment[] = [
  { id: "925", en: "92.5", hi: "92.5", price: "weight", tag: "S-", barcode: true, active: true, sort: 1 },
  { id: "mrp", en: "MRP Jewellery", hi: "MRP ज्वेलरी", price: "mrp", tag: "M-", barcode: true, active: true, sort: 2 },
  { id: "gifting", en: "Gifting", hi: "गिफ्टिंग", price: "mrp", tag: "G-", barcode: true, active: true, sort: 3 },
  { id: "jhewar", en: "Zewar", hi: "ज़ेवर", price: "weight", tag: "J-", barcode: false, active: true, sort: 4 },
  { id: "murti", en: "999 Murti", hi: "999 मूर्ति", price: "either", tag: "MT-", barcode: true, active: true, sort: 5 },
  { id: "bartan", en: "Bartan", hi: "बर्तन", price: "weight", tag: "B-", barcode: true, active: true, sort: 6 },
  { id: "gold", en: "Gold Foil", hi: "गोल्ड फ़ॉइल", price: "mrp", tag: "GF-", barcode: true, active: true, sort: 7 },
  { id: "coin", en: "Silver Coin", hi: "चाँदी सिक्का", price: "weight", tag: "C-", barcode: true, active: true, sort: 8 },
  { id: "repair", en: "Repairing / Other", hi: "रिपेयरिंग / अन्य", price: "amount", tag: "R-", barcode: true, active: true, sort: 9 },
];

export const DEFAULT_PURITY: PurityOption[] = [
  { value: 92.5, label: "92.5" },
  { value: 99.9, label: "999" },
  { value: 65, label: "60–70" },
  { value: 75, label: "70–80" },
  { value: 85, label: "80–90" },
  { value: 95, label: "90–100" },
];

let segments: Segment[] = DEFAULT_SEGMENTS;
let purity: PurityOption[] = DEFAULT_PURITY;

export function setRegistry(next: { segments?: Segment[]; purity?: PurityOption[] }) {
  if (next.segments?.length) segments = [...next.segments].sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id));
  if (next.purity?.length) purity = [...next.purity].sort((a, b) => a.value - b.value);
}

/** every segment, hidden ones too (to name old stock and bills) */
export const allSegments = () => segments;
/** segments offered on the bill screen */
export const billSegments = () => segments.filter((s) => s.active);
/** segments offered when adding stock (repairing / other is never stock) */
export const stockSegments = () => segments.filter((s) => s.active && s.price !== "amount");
export const findSegment = (id: string | null | undefined) => segments.find((s) => s.id === id);
/** whether tags of this segment carry a barcode / QR (unknown segments do) */
export const hasBarcode = (id: string | null | undefined) => findSegment(id)?.barcode !== false;
export const purityOptions = () => purity;

/** "60-70" → 65 (a range is kept as its middle), "999" → 99.9, "925" → 92.5, "80%" → 80 */
export function purityFrom(v: string): number | null {
  const s = v.replace(/%/g, "").trim();
  if (!s) return null;
  const range = s.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)$/i);
  if (range) {
    const mid = (Number(range[1]) + Number(range[2])) / 2;
    return mid > 0 && mid <= 100 ? mid : null;
  }
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n === 999) return 99.9;
  if (n === 925) return 92.5;
  return n <= 100 ? n : null;
}

/** how a typed purity is shown: "60-70" → "60–70", "99.9" → "999" */
export function purityLabelFrom(v: string): string {
  const s = v.replace(/%/g, "").trim();
  const range = s.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)$/i);
  if (range) return `${range[1]}–${range[2]}`;
  const n = Number(s);
  if (n === 99.9 || n === 999) return "999";
  if (n === 925) return "92.5";
  return s;
}

/** tag letters suggested for a new segment name: "Silver Payal" → "SP-" (not already used) */
export function suggestTag(name: string, taken: string[]): string {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  const base = (words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? "X").slice(0, 2)).slice(0, 3) || "X";
  const used = new Set(taken.map((x) => x.toUpperCase()));
  if (!used.has(base + "-")) return base + "-";
  for (let i = 2; i < 100; i++) if (!used.has(`${base}${i}-`)) return `${base}${i}-`;
  return base + "-";
}

/** a new segment's id from its name: "Silver Payal" → "silver-payal" (unique) */
export function segmentIdFrom(name: string, taken: string[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "segment";
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let i = 2; ; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
}
