/**
 * Stock by weight. Every stock entry (one row in `items`, one tag) has a net
 * weight and a piece count; bills take weight and pieces out of it. An entry
 * with no weight (e.g. MRP goods) is counted by pieces only.
 */

const EPS = 0.0005;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

export type StockEntry = { id: number; netWt: number; pcs: number; soldWt: number; soldPcs: number };

/** weight still in this entry (grams, never negative) */
export function leftWt(e: Pick<StockEntry, "netWt" | "soldWt">) {
  return Math.max(0, r3(Number(e.netWt) - Number(e.soldWt)));
}

/** pieces still in this entry (never negative) */
export function leftPcs(e: Pick<StockEntry, "pcs" | "soldPcs">) {
  return Math.max(0, Number(e.pcs) - Number(e.soldPcs));
}

/** nothing left: by weight when the entry has a weight, else by pieces */
export function isSoldOut(e: StockEntry) {
  return Number(e.netWt) > 0 ? leftWt(e) <= EPS : leftPcs(e) <= 0;
}

/** what one bill line takes out of stock */
export function lineNeed(qty: number, weightPerPc: number) {
  const pcs = Math.max(0, Math.round(qty));
  return { wt: r3(pcs * Math.max(0, weightPerPc)), pcs };
}

export type Take = { id: number; wt: number; pcs: number };

/**
 * Split a sale over stock entries in the order given (scanned entry first, then
 * oldest first). Takes only what is there; `short` is what stock could not cover.
 */
export function planTakes(entries: StockEntry[], need: { wt: number; pcs: number }) {
  let wt = need.wt;
  let pcs = need.pcs;
  const takes: Take[] = [];
  for (const e of entries) {
    if (wt <= EPS && pcs <= 0) break;
    if (isSoldOut(e)) continue;
    const w = Number(e.netWt) > 0 ? Math.min(wt, leftWt(e)) : 0;
    const p = Math.min(pcs, leftPcs(e));
    if (w <= EPS && p <= 0) continue;
    takes.push({ id: e.id, wt: r3(w), pcs: p });
    wt = r3(wt - w);
    pcs -= p;
  }
  return { takes, short: { wt: Math.max(0, wt), pcs: Math.max(0, pcs) } };
}

/** key for stock of one item of one type (product names compare without case) */
export const stockKey = (type: string, product: string) => `${type}|${product.trim().toLowerCase()}`;

export type StockLevel = {
  wt: number;
  pcs: number;
  weighed: boolean;
  /** labour to fill on a typed bill line of this item, if known */
  labour: number | null;
};
