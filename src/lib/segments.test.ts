import { describe, expect, it } from "vitest";
import { DEFAULT_SEGMENTS, findSegment, purityFrom, purityLabelFrom, segmentIdFrom, setRegistry, stockSegments, suggestTag } from "./segments";
import { lineCalc } from "./billing";
import { typeTag } from "./tag-prefix";

describe("segments", () => {
  it("suggests tag letters that are free", () => {
    expect(suggestTag("Silver Payal", ["S-", "M-"])).toBe("SP-");
    expect(suggestTag("Silver", ["SI-"])).toBe("SI2-");
    expect(suggestTag("Bartan", [])).toBe("BA-");
  });
  it("makes a stable unique id from the name", () => {
    expect(segmentIdFrom("Silver Payal", [])).toBe("silver-payal");
    expect(segmentIdFrom("Silver Payal", ["silver-payal"])).toBe("silver-payal-2");
  });
  it("reads purity as typed", () => {
    expect(purityFrom("60-70")).toBe(65);
    expect(purityFrom("50 to 60")).toBe(55);
    expect(purityFrom("999")).toBe(99.9);
    expect(purityFrom("80%")).toBe(80);
    expect(purityFrom("150")).toBeNull();
    expect(purityLabelFrom("60-70")).toBe("60–70");
    expect(purityLabelFrom("99.9")).toBe("999");
  });
  it("prices a segment added in Settings the way it was set", () => {
    setRegistry({ segments: [...DEFAULT_SEGMENTS, { id: "silver-payal", en: "Silver Payal", hi: "", price: "weight", tag: "SP-", barcode: true, active: true, sort: 10 }] });
    expect(findSegment("silver-payal")?.price).toBe("weight");
    expect(lineCalc({ type: "silver-payal", qty: 1, weight: 10, rate: 155, labour: 20, discount: 0 }).gross).toBe(1750);
    expect(typeTag("silver-payal", 31)).toBe("SP-0031");
    expect(stockSegments().some((s) => s.id === "repair")).toBe(false);
    setRegistry({ segments: DEFAULT_SEGMENTS });
  });
});
