import { describe, expect, it } from "vitest";
import { isSoldOut, leftWt, lineNeed, planTakes } from "./stock";

const kada = (id: number, netWt: number, pcs: number, soldWt = 0, soldPcs = 0) => ({ id, netWt, pcs, soldWt, soldPcs });

describe("stock by weight", () => {
  it("selling 10 g of a 100 g kada lot leaves 90 g", () => {
    const { takes, short } = planTakes([kada(1, 100, 10)], lineNeed(1, 10));
    expect(takes).toEqual([{ id: 1, wt: 10, pcs: 1 }]);
    expect(short).toEqual({ wt: 0, pcs: 0 });
    expect(leftWt({ netWt: 100, soldWt: 10 })).toBe(90);
  });

  it("takes from the scanned entry first, then the next", () => {
    const { takes } = planTakes([kada(2, 15, 1), kada(1, 100, 10)], lineNeed(2, 10));
    expect(takes).toEqual([
      { id: 2, wt: 15, pcs: 1 },
      { id: 1, wt: 5, pcs: 1 },
    ]);
  });

  it("skips empty entries and reports what is short", () => {
    const { takes, short } = planTakes([kada(1, 20, 2, 20, 2), kada(3, 8, 1)], lineNeed(1, 10));
    expect(takes).toEqual([{ id: 3, wt: 8, pcs: 1 }]);
    expect(short).toEqual({ wt: 2, pcs: 0 });
  });

  it("counts weightless (MRP) stock by pieces", () => {
    const set = kada(4, 0, 5);
    const { takes } = planTakes([set], lineNeed(2, 0));
    expect(takes).toEqual([{ id: 4, wt: 0, pcs: 2 }]);
    expect(isSoldOut({ ...set, soldPcs: 5 })).toBe(true);
  });

  it("weight decides sold-out for weighed stock", () => {
    expect(isSoldOut(kada(1, 100, 10, 100, 9))).toBe(true);
    expect(isSoldOut(kada(1, 100, 10, 95, 10))).toBe(false);
  });
});
