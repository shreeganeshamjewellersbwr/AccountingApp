import { describe, expect, it } from "vitest";
import { dateFrom, parseCsv, purityFrom, sheetToRows, templateCsv, typeFromText } from "./stock-import";

describe("stock import", () => {
  it("reads the template back", () => {
    const { rows, errors } = sheetToRows(parseCsv(templateCsv()));
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ type: "925", category: "Ladies Kada", pcs: 2, grossWt: 25.5, purity: 92.5, labour: 25, purchaseRateKg: 152000, purchaseDate: "2026-12-14", tagAuto: true });
    // MRP: per-piece prices become totals for the entry
    expect(rows[1]).toMatchObject({ type: "mrp", pcs: 10, grossWt: 0, fixedSalePrice: 7990, labour: 7990, labourType: "fixed", purchasePrice: 4500, purchasePriceManual: true });
  });
  it("handles quotes, commas and other column spellings", () => {
    const csv = 'product,net wt,tunch,PR\n"Kada, heavy",10,92.5,"2,60,000"\n';
    const { rows, errors } = sheetToRows(parseCsv(csv));
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ category: "Kada, heavy", grossWt: 10, purchaseRateKg: 260000, type: "925" });
  });
  it("says which row is wrong", () => {
    const { rows, errors } = sheetToRows([["Type", "Item", "Net Weight"], ["Plastic", "Kada", 5], ["92.5", "Kada", ""], ["MRP", "Cup", ""]]);
    expect(rows).toHaveLength(0);
    expect(errors).toEqual([
      'Row 2: type "Plastic" is not one of the segments (92.5, MRP Jewellery, Gifting, Zewar, 999 Murti, Bartan, Gold Foil, Silver Coin)',
      "Row 3: Net Weight is empty",
      "Row 4: this row is sold at MRP: it needs a Sale Price",
    ]);
  });
  it("knows the types and dates", () => {
    expect(typeFromText("Zewar")).toBe("jhewar");
    expect(typeFromText("German Silver")).toBe("gifting");
    expect(typeFromText("MRP Jewellery")).toBe("mrp");
    expect(typeFromText("999 Murti")).toBe("murti");
    expect(typeFromText("Bartan")).toBe("bartan");
    expect(typeFromText("Gold Foil")).toBe("gold");
    expect(typeFromText("Silver Coin")).toBe("coin");
    expect(purityFrom("60-70")).toBe(65);
    expect(purityFrom("999")).toBe(99.9);
    expect(purityFrom("92.5")).toBe(92.5);
    expect(dateFrom("5/1/26")).toBe("2026-01-05");
    expect(dateFrom(new Date("2026-03-02T00:00:00Z"))).toBe("2026-03-02");
  });
});
