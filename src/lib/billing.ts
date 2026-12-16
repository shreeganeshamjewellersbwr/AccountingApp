/**
 * Billing maths. Every product line is:
 *   amount = qty × (weight per piece × rate per gram + labour per piece) − discount
 * Rupees are rounded to whole numbers per line, so the bill always adds up.
 */

/**
 * The shop's segments (Dec 2026 lists). How each is priced:
 *  - weight: (bhav + making per gram) × weight
 *  - mrp:    a fixed price per piece (the MRP on the tag)
 *  - either: chosen per item when it is added (999 Murti)
 *  - amount: typed on the bill, never in stock (repairing, other)
 * Ids stay stable: "jhewar" is Zewar, "gold" is Gold Foil, "mrp" is MRP Jewellery.
 */
export type PriceMode = "weight" | "mrp" | "either" | "amount";

export const BILL_TYPES = [
  { id: "925", en: "92.5", hi: "92.5", price: "weight" },
  { id: "mrp", en: "MRP Jewellery", hi: "MRP ज्वेलरी", price: "mrp" },
  { id: "gifting", en: "Gifting", hi: "गिफ्टिंग", price: "mrp" },
  { id: "jhewar", en: "Zewar", hi: "ज़ेवर", price: "weight" },
  { id: "murti", en: "999 Murti", hi: "999 मूर्ति", price: "either" },
  { id: "bartan", en: "Bartan", hi: "बर्तन", price: "weight" },
  { id: "gold", en: "Gold Foil", hi: "गोल्ड फ़ॉइल", price: "mrp" },
  { id: "coin", en: "Silver Coin", hi: "चाँदी सिक्का", price: "weight" },
  { id: "repair", en: "Repairing / Other", hi: "रिपेयरिंग / अन्य", price: "amount" },
] as const satisfies readonly { id: string; en: string; hi: string; price: PriceMode }[];

export type BillType = (typeof BILL_TYPES)[number]["id"];
export const BILL_TYPE_IDS = BILL_TYPES.map((b) => b.id) as [BillType, ...BillType[]];

export function isBillType(v: unknown): v is BillType {
  return BILL_TYPES.some((b) => b.id === v);
}

export function priceMode(type: string | undefined): PriceMode {
  return BILL_TYPES.find((b) => b.id === type)?.price ?? "weight";
}

/** segments that are kept as stock (repairing / other is only typed on bills) */
export const STOCK_TYPES = BILL_TYPES.filter((b) => b.price !== "amount");
export const isStockType = (type: string | undefined) => priceMode(type) !== "amount";

/** sold by weight on this line: a weight segment, or a 999 murti entered with its weight */
export const soldByWeight = (type: string | undefined, weight: number) => {
  const m = priceMode(type);
  return m === "weight" || (m === "either" && weight > 0);
};

/** a stock item sold at a fixed price per piece: MRP segments, or a 999 murti entered with a price instead of weight */
export function isMrpItem(it: { type?: string | null; netWt?: number | null }): boolean {
  const m = priceMode(it.type ?? undefined);
  return m === "mrp" || m === "amount" || (m === "either" && !(Number(it.netWt) > 0));
}

export function billTypeLabel(id: string, lang: "en" | "hi") {
  const b = BILL_TYPES.find((x) => x.id === id);
  return b ? b[lang] : id;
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
  const m = BILL_TYPES.find((b) => b.id === type)?.price;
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
