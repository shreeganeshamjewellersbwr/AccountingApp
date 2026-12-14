import { describe, expect, it } from "vitest";
import { barcodeValue, isShortCode } from "./barcode";

describe("barcodeValue", () => {
  it("keeps only the number of a prefixed tag", () => {
    expect(barcodeValue("SG-0002")).toBe("0002");
    expect(barcodeValue("SGJ12345")).toBe("12345");
  });
  it("leaves other tags whole", () => {
    expect(barcodeValue("KADA-A")).toBe("KADA-A");
    expect(barcodeValue("SG-1A")).toBe("SG-1A");
  });
  it("knows a short scanned code", () => {
    expect(isShortCode("0002")).toBe(true);
    expect(isShortCode("SG-0002")).toBe(false);
  });
});
