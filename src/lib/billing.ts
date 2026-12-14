/**
 * Billing maths. Every product line is:
 *   amount = qty × (weight per piece × rate per gram + labour per piece) − discount
 * Rupees are rounded to whole numbers per line, so the bill always adds up.
 */

export const BILL_TYPES = [
  { id: "925", en: "92.5", hi: "92.5" },
  { id: "gifting", en: "Gifting", hi: "गिफ्टिंग" },
  { id: "jhewar", en: "Jhewar", hi: "जेवर" },
  { id: "mrp", en: "MRP", hi: "MRP" },
  { id: "gold", en: "Gold", hi: "सोना" },
] as const;

export type BillType = (typeof BILL_TYPES)[number]["id"];
export const BILL_TYPE_IDS = BILL_TYPES.map((b) => b.id) as [BillType, ...BillType[]];

export function isBillType(v: unknown): v is BillType {
  return BILL_TYPES.some((b) => b.id === v);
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
  /** ₹ per piece; ₹ per gram on a 92.5 line (see labourPerGram) */
  labour: number;
  /** ₹ off this line */
  discount: number;
  /** the bill type; 92.5 lines charge labour per gram */
  type?: string;
};

/** 92.5 bills charge labour per gram: amount = qty × weight × (rate + labour) − discount */
export const labourPerGram = (type: string | undefined) => type === "925";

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
  const labour = labourPerGram(l.type)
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
