import { describe, expect, it } from "vitest";
import { typeTag } from "./tag-prefix";
import { barcodeValue } from "./barcode";

describe("typeTag", () => {
  it("gives each type its letters", () => {
    expect(typeTag("925", 12)).toBe("S-0012");
    expect(typeTag("gifting", 13)).toBe("G-0013");
    expect(typeTag("jhewar", 14)).toBe("J-0014");
    expect(typeTag("mrp", 15)).toBe("M-0015");
    expect(typeTag("gold", 16)).toBe("AU-0016");
    expect(typeTag("other", 17)).toBe("SG-0017");
  });
  it("keeps only the number in the barcode", () => {
    expect(barcodeValue(typeTag("gold", 16))).toBe("0016");
  });
});
