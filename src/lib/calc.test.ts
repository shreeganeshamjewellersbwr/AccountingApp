import { describe, expect, it } from "vitest";
import { purchasePrice, r3, rupee, salePrice, weights } from "./calc";

describe("worked check from SPEC.md", () => {
  // gross 52.500, less 2.500 → net 50.000; 92.5% → fine 46.250 g; R ₹95,000/kg
  // → silver ₹4,394; labour 12/g → ₹600; sale ₹4,994. Purchase labour 6/g → cost ₹4,694; profit ₹300.
  const { net, fine } = weights(52.5, 2.5, 92.5);
  const item = { netWt: net, fineWt: fine, labourType: "per_gram", labour: 12, stoneCharge: 0 };

  it("computes net and fine weight", () => {
    expect(net).toBe(50);
    expect(fine).toBe(46.25);
  });

  it("computes the sale price", () => {
    const p = salePrice(item, 95000);
    expect(p).toEqual({ silver: 4394, labour: 600, stone: 0, total: 4994, fixed: false });
  });

  it("computes the purchase price", () => {
    const cost = purchasePrice({ netWt: net, fineWt: fine, purchaseRateKg: 95000, purchaseLabourG: 6 });
    expect(cost).toBe(4694);
  });
});

describe("pricing rules", () => {
  it("fixed labour per piece", () => {
    const p = salePrice({ netWt: 10, fineWt: 9.25, labourType: "fixed", labour: 250, stoneCharge: 40 }, 95000);
    expect(p.silver).toBe(879); // 9.25 × 95 = 878.75
    expect(p.labour).toBe(250);
    expect(p.stone).toBe(40);
    expect(p.total).toBe(1169);
  });

  it("fixed sale price overrides the formula", () => {
    const p = salePrice(
      { netWt: 10, fineWt: 9.25, labourType: "per_gram", labour: 12, stoneCharge: 0, fixedSalePrice: 1500 },
      95000,
    );
    expect(p).toEqual({ silver: 0, labour: 0, stone: 0, total: 1500, fixed: true });
  });

  it("net-weight pricing basis uses net instead of fine", () => {
    const p = salePrice({ netWt: 50, fineWt: 46.25, labourType: "per_gram", labour: 0, stoneCharge: 0 }, 95000, "net");
    expect(p.silver).toBe(4750);
  });

  it("weights round to 3 decimals and never go negative", () => {
    expect(weights(10.0005, 0, 92.5).net).toBe(10.001);
    expect(weights(1, 2, 92.5)).toEqual({ net: 0, fine: 0 });
    expect(r3(0.1 + 0.2)).toBe(0.3);
    expect(rupee(2.5)).toBe(3);
    expect(rupee(-2.5)).toBe(-3);
  });
});

describe("92.5 purchase cost", () => {
  it("is net × (rate + labour)", async () => {
    const { purchaseBasis, purchasePrice } = await import("./calc");
    // 10 g at ₹152/g + ₹12/g labour = ₹1,640
    expect(purchasePrice({ netWt: 10, fineWt: 9.25, purchaseRateKg: 152_000, purchaseLabourG: 12 }, purchaseBasis("925", "fine"))).toBe(1640);
    expect(purchaseBasis("jhewar", "fine")).toBe("net");
    expect(purchaseBasis("gifting", "fine")).toBe("fine");
  });
  it("shows purity as the shop's labels", async () => {
    const { purityLabel } = await import("./calc");
    expect(purityLabel(99.9)).toBe("999");
    expect(purityLabel(65)).toBe("60–70");
    expect(purityLabel(92.5)).toBe("92.5");
  });
});
