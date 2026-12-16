/**
 * Billing maths. Every product line is:
 *   amount = qty × (weight per piece × rate per gram + labour per piece) − discount
 * Rupees are rounded to whole numbers per line, so the bill always adds up.
 */

import { allSegments, findSegment, type PriceMode } from "./segments";

/** a segment id (segments are edited in Settings, see ./segments) */
export type BillType = string;
export type { PriceMode };

export function isBillType(v: unknown): v is BillType {
  return typeof v === "string" && allSegments().some((b) => b.id === v);
}

export function priceMode(type: string | undefined): PriceMode {
  return findSegment(type)?.price ?? "weight";
}

export const isStockType = (type: string | undefined) => priceMode(type) !== "amount";

/** sold by weight on this line: a weight segment, or an "either" item entered with its weight */
export const soldByWeight = (type: string | undefined, weight: number) => {
  const m = priceMode(type);
  return m === "weight" || (m === "either" && weight > 0);
};

/** a stock item sold at a fixed price per piece: MRP segments, or an "either" item entered with a price instead of weight */
export function isMrpItem(it: { type?: string | null; netWt?: number | null }): boolean {
  const m = priceMode(it.type ?? undefined);
  return m === "mrp" || m === "amount" || (m === "either" && !(Number(it.netWt) > 0));
}

export function billTypeLabel(id: string, lang: "en" | "hi") {
  const b = findSegment(id);
  return b ? (lang === "hi" && b.hi ? b.hi : b.en) : id;
}

const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
};
export const rupee = (v: number) => Math.round(n(v));

export type LineInput = {
  qty: number;
  /** grams, per piece */
  weight: number;
  /** ₹ per gram */
  rate: number;
  /** ₹ per piece; ₹ per gram (making) on a line sold by weight (see labourPerGram) */
  labour: number;
  /** ₹ off this line */
  discount: number;
  /** the segment; weight segments charge making per gram */
  type?: string;
};

/** segments sold by weight charge making per gram: amount = qty × weight × (bhav + making) − discount */
export const labourPerGram = (type: string | undefined) => {
  const m = findSegment(type)?.price;
  return m === "weight" || m === "either";
};

export type LineCalc = {
  /** qty × weight */
  totalWeight: number;
  /** qty × weight × rate */
  metal: number;
  /** qty × labour (92.5: qty × weight × labour) */
  labour: number;
  /** before discount */
  gross: number;
  discount: number;
  /** what the customer pays for this line */
  amount: number;
};

export function lineCalc(l: LineInput): LineCalc {
  const qty = Math.max(0, Math.round(n(l.qty)));
  const totalWeight = Math.round(qty * n(l.weight) * 1000) / 1000;
  const metal = rupee(qty * n(l.weight) * n(l.rate));
  const labour = labourPerGram(l.type) && n(l.weight) > 0
    ? rupee(qty * n(l.weight) * (n(l.rate) + n(l.labour))) - metal
    : rupee(qty * n(l.labour));
  const gross = metal + labour;
  const discount = rupee(n(l.discount));
  return { totalWeight, metal, labour, gross, discount, amount: gross - discount };
}

export type BillTotals = {
  /** Σ line gross (before discounts) */
  itemTotal: number;
  /** Σ line discounts */
  discount: number;
  /** Σ line amounts */
  payable: number;
  paid: number;
  /** still owed by the customer (never negative) */
  due: number;
  /** returned to the customer when paid more than payable */
  change: number;
  totalWeight: number;
  pieces: number;
};

export function billTotals(lines: LineInput[], pay: { cash: number; upi: number; bank: number }): BillTotals {
  let itemTotal = 0;
  let discount = 0;
  let totalWeight = 0;
  let pieces = 0;
  for (const l of lines) {
    const c = lineCalc(l);
    itemTotal += c.gross;
    discount += c.discount;
    totalWeight += c.totalWeight;
    pieces += Math.max(0, Math.round(n(l.qty)));
  }
  const payable = itemTotal - discount;
  const paid = rupee(n(pay.cash)) + rupee(n(pay.upi)) + rupee(n(pay.bank));
  const balance = payable - paid;
  return {
    itemTotal,
    discount,
    payable,
    paid,
    due: balance > 0 ? balance : 0,
    change: balance < 0 ? -balance : 0,
    totalWeight: Math.round(totalWeight * 1000) / 1000,
    pieces,
  };
}
