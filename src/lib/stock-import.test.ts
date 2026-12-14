import { describe, expect, it } from "vitest";
import { dateFrom, parseCsv, sheetToRows, templateCsv, typeFromText } from "./stock-import";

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
      'Row 2: type "Plastic" is not 92.5, Gifting, Jhewar, MRP or Gold',
      "Row 3: Net Weight is empty",
      "Row 4: MRP row needs a Sale Price",
    ]);
  });
  it("knows the types and dates", () => {
    expect(typeFromText("Zewar")).toBe("jhewar");
    expect(typeFromText("German Silver")).toBe("mrp");
    expect(dateFrom("5/1/26")).toBe("2026-01-05");
    expect(dateFrom(new Date("2026-03-02T00:00:00Z"))).toBe("2026-03-02");
  });
});
