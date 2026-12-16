import { describe, expect, it } from "vitest";
import { billTotals, lineCalc } from "./billing";

describe("lineCalc", () => {
  it("qty × (weight × rate + labour) − discount", () => {
    // the shop's own example: 2 pcs, 10 g each, ₹150/g, ₹100 labour per piece, ₹50 off
    const c = lineCalc({ qty: 2, weight: 10, rate: 150, labour: 100, discount: 50 });
    expect(c.metal).toBe(3000);
    expect(c.labour).toBe(200);
    expect(c.gross).toBe(3200);
    expect(c.amount).toBe(3150);
    expect(c.totalWeight).toBe(20);
  });
  it("rounds rupees and handles decimals in grams", () => {
    const c = lineCalc({ qty: 1, weight: 12.345, rate: 151.5, labour: 0, discount: 0 });
    expect(c.metal).toBe(1870); // 1870.27
    expect(c.amount).toBe(1870);
  });
  it("92.5: labour is per gram — qty × weight × (rate + labour) − discount", () => {
    // 2 pcs of 10 g, silver ₹150/g, labour ₹20/g, ₹50 off → 2 × 10 × 170 − 50
    const c = lineCalc({ type: "925", qty: 2, weight: 10, rate: 150, labour: 20, discount: 50 });
    expect(c.metal).toBe(3000);
    expect(c.labour).toBe(400);
    expect(c.gross).toBe(3400);
    expect(c.amount).toBe(3350);
  });
  it("92.5 rounds the whole line once", () => {
    const c = lineCalc({ type: "925", qty: 1, weight: 12.345, rate: 151.5, labour: 18.5, discount: 0 });
    expect(c.gross).toBe(2099); // 12.345 × 170 = 2098.65
  });
  it("weight segments: (bhav + making) × weight", () => {
    // silver coin 10 g at ₹155/g + ₹20 making = ₹1,750 (the shop's example)
    for (const type of ["coin", "jhewar", "bartan", "murti"]) {
      expect(lineCalc({ type, qty: 1, weight: 10, rate: 155, labour: 20, discount: 0 }).gross).toBe(1750);
    }
  });
  it("MRP segments: price per piece", () => {
    for (const type of ["mrp", "gifting", "gold", "repair"]) {
      expect(lineCalc({ type, qty: 2, weight: 0, rate: 0, labour: 799, discount: 0 }).gross).toBe(1598);
    }
  });
  it("999 murti: by weight when it has one, else its MRP", () => {
    expect(lineCalc({ type: "murti", qty: 1, weight: 0, rate: 0, labour: 2500, discount: 0 }).gross).toBe(2500);
    expect(lineCalc({ type: "murti", qty: 1, weight: 50, rate: 150, labour: 10, discount: 0 }).gross).toBe(8000);
  });
  it("treats blanks as zero", () => {
    expect(lineCalc({ qty: 1, weight: NaN, rate: 150, labour: 0, discount: 0 }).amount).toBe(0);
  });
});

describe("billTotals", () => {
  const lines = [
    { qty: 2, weight: 10, rate: 150, labour: 100, discount: 50 },
    { qty: 1, weight: 5, rate: 150, labour: 80, discount: 0 },
  ];
  it("adds lines and splits cash / UPI / bank", () => {
    const t = billTotals(lines, { cash: 2000, upi: 1000, bank: 0 });
    expect(t.itemTotal).toBe(3200 + 830);
    expect(t.discount).toBe(50);
    expect(t.payable).toBe(3980);
    expect(t.paid).toBe(3000);
    expect(t.due).toBe(980);
    expect(t.change).toBe(0);
    expect(t.pieces).toBe(3);
    expect(t.totalWeight).toBe(25);
  });
  it("gives change when overpaid", () => {
    const t = billTotals(lines, { cash: 0, upi: 0, bank: 4000 });
    expect(t.due).toBe(0);
    expect(t.change).toBe(20);
  });
});
