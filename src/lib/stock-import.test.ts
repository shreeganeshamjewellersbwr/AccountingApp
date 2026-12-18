import { describe, expect, it } from "vitest";
import { dateFrom, parseCsv, purityFrom, ratesSheets, segmentFromSheet, sheetToRates, sheetToRows, templateFields, templateSheets, templateTable, typeFromText } from "./stock-import";
import { DEFAULT_SEGMENTS, setRegistry } from "./segments";

describe("stock import", () => {
  it("reads each segment's template back as that segment", () => {
    const w = sheetToRows(templateTable("jhewar"), "jhewar");
    expect(w.errors).toEqual([]);
    expect(w.rows).toHaveLength(2);
    expect(w.rows[0]).toMatchObject({ type: "jhewar", pcs: 2, grossWt: 25.5, labour: 25, purchaseRateKg: null, purchaseDate: "2026-12-14", tagAuto: true });
    // MRP: per-piece prices become totals for the entry
    const m = sheetToRows(templateTable("mrp"), "mrp");
    expect(m.errors).toEqual([]);
    expect(m.rows[0]).toMatchObject({ type: "mrp", pcs: 10, grossWt: 0, fixedSalePrice: 7990, labour: 7990, labourType: "fixed", purchasePrice: null });
    // 999 murti: one row by weight, one at MRP
    const e = sheetToRows(templateTable("murti"), "murti");
    expect(e.errors).toEqual([]);
    expect(e.rows.map((r) => r.grossWt > 0)).toEqual([true, false]);
  });
  it("gives each segment only its own columns, without Type or purchase rates", () => {
    expect(templateFields("925")).toEqual(["item", "design", "pcs", "net", "purity", "labour", "supplier", "pdate", "pbill", "tag", "note"]);
    expect(templateFields("mrp")).toEqual(["item", "design", "pcs", "sale", "supplier", "pdate", "pbill", "tag", "note"]);
    expect(templateFields("murti")).toContain("sale");
    expect(templateFields("murti")).toContain("net");
    const [stock, example, help] = templateSheets("jhewar");
    expect(stock.sheet).toBe("Zewar");
    expect(stock.data).toHaveLength(1);
    expect(example.data).toHaveLength(3);
    expect(help.sheet).toBe("How to fill");
    expect(segmentFromSheet("Zewar")).toBe("jhewar");
    expect(segmentFromSheet("92.5")).toBe("925");
    expect(segmentFromSheet("Stock")).toBeNull();
    const names = stock.data[0].map((c) => (c && typeof c === "object" && "value" in c ? c.value : null));
    expect(sheetToRows([names, ["Kada", null, null, 10, "70"]], "jhewar").rows[0]).toMatchObject({ type: "jhewar", grossWt: 10, purity: 70 });
  });
  it("reads the owner's purchase rates sheet", () => {
    const [sheet] = ratesSheets([
      { tag: "J-0007", type: "jhewar", category: "Kada", name: "", pcs: 1, netWt: 20, supplier: "", purchaseBillNo: "", byPiece: false },
      { tag: "M-0008", type: "mrp", category: "Ring", name: "", pcs: 4, netWt: 0, supplier: "", purchaseBillNo: "", byPiece: true },
    ]);
    expect(sheet.data).toHaveLength(3);
    const head = sheet.data[0].map((c) => (c && typeof c === "object" && "value" in c ? c.value : null)) as string[];
    const at = (n: string) => head.indexOf(n);
    const row = (tag: string, rate: unknown, lab: unknown, price: unknown) => {
      const r: unknown[] = head.map(() => null);
      r[at("Tag")] = tag;
      r[at("Purchase Rate (₹ per g)")] = rate;
      r[at("Purchase Labour (₹ per g)")] = lab;
      r[at("Purchase Price (₹ per pc)")] = price;
      return r as (string | number | null)[];
    };
    const { rows, errors, empty } = sheetToRates([head, row("j-0007", 152, 10, null), row("M-0008", null, null, 450), row("S-0009", null, null, null), row("S-0010", "abc", null, null)]);
    expect(rows).toEqual([
      { row: 2, tag: "J-0007", purchaseRateKg: 152000, purchaseLabourG: 10, pricePerPc: null },
      { row: 3, tag: "M-0008", purchaseRateKg: null, purchaseLabourG: null, pricePerPc: 450 },
    ]);
    expect(empty).toBe(1);
    expect(errors).toEqual(["Row 5 (S-0010): Purchase Rate is not a number"]);
    expect(sheetToRates([["Item", "Net"], ["Kada", 5]]).errors[0]).toMatch(/not the purchase rates file/);
  });
  it("knows a segment made in Settings", () => {
    setRegistry({ segments: [...DEFAULT_SEGMENTS, { id: "silver-payal", en: "Silver Payal", hi: "", price: "weight", tag: "SP-", barcode: true, active: true, sort: 20 }] });
    expect(typeFromText("Silver Payal")).toBe("silver-payal");
    setRegistry({ segments: DEFAULT_SEGMENTS });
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
      "Row 4: this row is sold at MRP: it needs the MRP (₹ per pc)",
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
