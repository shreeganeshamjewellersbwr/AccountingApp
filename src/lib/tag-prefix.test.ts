import { describe, expect, it } from "vitest";
import { typeTag } from "./tag-prefix";
import { barcodeValue } from "./barcode";

describe("typeTag", () => {
  it("gives each type its letters", () => {
    expect(typeTag("925", 12)).toBe("S-0012");
    expect(typeTag("gifting", 13)).toBe("G-0013");
    expect(typeTag("jhewar", 14)).toBe("J-0014");
    expect(typeTag("mrp", 15)).toBe("M-0015");
    expect(typeTag("gold", 16)).toBe("GF-0016");
    expect(typeTag("murti", 18)).toBe("MT-0018");
    expect(typeTag("bartan", 19)).toBe("B-0019");
    expect(typeTag("coin", 20)).toBe("C-0020");
    expect(typeTag("other", 17)).toBe("SG-0017");
  });
  it("keeps only the number in the barcode", () => {
    expect(barcodeValue(typeTag("gold", 16))).toBe("0016");
  });
});
