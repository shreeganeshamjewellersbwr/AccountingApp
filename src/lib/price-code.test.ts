import { describe, expect, it } from "vitest";
import { encodeDigits, isValidPriceCode, prOnTag, rateInLakh } from "./price-code";

describe("price code", () => {
  it("writes the rate in lakhs", () => {
    expect(rateInLakh(260_000)).toBe("2.60");
    expect(rateInLakh(2_600_000)).toBe("26.00");
    expect(rateInLakh(147_810)).toBe("1.48");
  });
  it("swaps digits 1-9,0 for the code letters", () => {
    // B=1 L=2 A=3 C=4 K=5 H=6 O=7 R=8 S=9 E=0
    expect(encodeDigits("2.60", "BLACKHORSE")).toBe("L.HE");
    expect(prOnTag(2_600_000, "BLACKHORSE")).toBe("LH.EE");
  });
  it("prints plain digits without a code", () => {
    expect(prOnTag(260_000, "")).toBe("2.60");
  });
  it("accepts only 10 different letters", () => {
    expect(isValidPriceCode("BLACKHORSE")).toBe(true);
    expect(isValidPriceCode("BLACKHORSS")).toBe(false);
    expect(isValidPriceCode("ABC")).toBe(false);
    expect(isValidPriceCode("")).toBe(true);
  });
});
