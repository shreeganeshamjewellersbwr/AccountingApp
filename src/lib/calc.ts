/**
 * All pricing formulas from SPEC.md, in one place.
 *
 *  - Silver rate R is ₹ per kg of pure (999) silver.
 *  - Weights are grams to 3 decimals; money is rounded to whole rupees.
 *  - Net = Gross − Less;  Fine = Net × Purity / 100
 *  - Sale = Silver + Labour + Stone, where Silver = Fine × R / 1000
 *    (or Net × R / 1000 when the shop prices on net weight — see PricingBasis)
 *  - Purchase = Fine × R_purchase / 1000 + Net × PurchaseLabourPerGram
 *  - Old silver = Weight × Tunch / 100 × R / 1000
 */

import { labourPerGram } from "./billing";

export type PricingBasis = "fine" | "net";
export type LabourType = "per_gram" | "fixed";

/** round to 3 decimals (grams) without binary float surprises like 1.0005 → 1.000 */
export function r3(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.round((x + Number.EPSILON) * 1000) / 1000;
}

/** round to whole rupees (half away from zero) */
export function rupee(x: number): number {
  if (!Number.isFinite(x)) return 0;
  const r = Math.round(Math.abs(x) + 1e-9);
  return x < 0 ? -r : r;
}

export function num(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(/,/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function weights(gross: number, less: number, purity: number) {
  const net = r3(Math.max(0, num(gross) - num(less)));
  const fine = r3((net * num(purity)) / 100);
  return { net, fine };
}

/** weight the silver value is computed on, per the shop's pricing basis */
export function pricedWeight(net: number, fine: number, basis: PricingBasis): number {
  return basis === "net" ? net : fine;
}

export type PriceInput = {
  netWt: number;
  fineWt: number;
  labourType: LabourType | string;
  labour: number;
  stoneCharge: number;
  fixedSalePrice?: number | null;
};

export type SaleBreakdown = {
  silver: number;
  labour: number;
  stone: number;
  total: number;
  /** true when the item's fixed sale price replaced the formula */
  fixed: boolean;
};

export function salePrice(item: PriceInput, rateKg: number, basis: PricingBasis = "fine"): SaleBreakdown {
  const fixedPrice = item.fixedSalePrice;
  if (fixedPrice != null && num(fixedPrice) > 0) {
    const total = rupee(num(fixedPrice));
    return { silver: 0, labour: 0, stone: 0, total, fixed: true };
  }
  const w = pricedWeight(num(item.netWt), num(item.fineWt), basis);
  const silver = rupee((w * num(rateKg)) / 1000);
  const labour = rupee(
    item.labourType === "fixed" ? num(item.labour) : num(item.netWt) * num(item.labour),
  );
  const stone = rupee(num(item.stoneCharge));
  return { silver, labour, stone, total: silver + labour + stone, fixed: false };
}

export function purchasePrice(
  input: { netWt: number; fineWt: number; purchaseRateKg: number; purchaseLabourG: number },
  basis: PricingBasis = "fine",
): number {
  const w = pricedWeight(num(input.netWt), num(input.fineWt), basis);
  return rupee((w * num(input.purchaseRateKg)) / 1000 + num(input.netWt) * num(input.purchaseLabourG));
}

/** stock sold by weight is priced, and bought, on net weight: net × (bhav + making) */
export function purchaseBasis(type: string | undefined, basis: PricingBasis): PricingBasis {
  return labourPerGram(type) ? "net" : basis;
}

/** the shop's purity choices (a label only: price is on net weight). Ranges are kept as their middle value. */
export const PURITY_OPTIONS = [
  { value: 92.5, label: "92.5" },
  { value: 99.9, label: "999" },
  { value: 65, label: "60–70" },
  { value: 75, label: "70–80" },
  { value: 85, label: "80–90" },
  { value: 95, label: "90–100" },
] as const;
export const PURITY_PRESETS = PURITY_OPTIONS.map((o) => o.value);

/** how a purity is shown: 92.5, 999, or its range ("60–70") */
export function purityLabel(p: number | null | undefined): string {
  const v = num(p);
  return PURITY_OPTIONS.find((o) => o.value === v)?.label ?? `${v}`;
}

/** ₹/kg → ₹/g, shown next to the rate */
export function perGram(rateKg: number): number {
  return Math.round(num(rateKg) / 10) / 100;
}
