import { describe, expect, it } from "vitest";
import { dateFrom, itemChoices, parseCsv, templateDropdowns, purityFrom, ratesSheets, segmentFromSheet, sheetToRates, sheetToRows, templateFields, templateSheets, templateTable, typeFromText } from "./stock-import";
import { DEFAULT_SEGMENTS, setRegistry } from "./segments";

describe("stock import", () => {
  it("reads each segment's template back as that segment", () => {
    const w = sheetToRows(templateTable("jhewar"), "jhewar");
    expect(w.errors).toEqual([]);
    expect(w.rows).toHaveLength(2);
    expect(w.rows[0]).toMatchObject({ type: "jhewar", pcs: 2, grossWt: 25.5, supplierNetWt: null, secretCode: "K5", labour: 25, purchaseRateKg: null, supplier: "Ramesh Silver", purchaseDate: null, tagAuto: true });
    // the owner's has the purchaser weight and both labours
    expect(sheetToRows(templateTable("jhewar", true), "jhewar").rows[0]).toMatchObject({ grossWt: 25.5, supplierNetWt: 25.7, purchaseRateKg: 152000, purchaseLabourG: 10, labour: 25 });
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
    expect(templateFields("925")).toEqual(["item", "pcs", "net", "purity", "secret", "labour", "supplier", "tag", "note"]);
    expect(templateFields("925", true)).toEqual(["item", "pcs", "snet", "net", "purity", "secret", "prate", "plabour", "labour", "supplier", "tag", "note"]);
    // nothing about the purchase reaches a staff member's file
    expect(JSON.stringify(templateSheets("925"))).not.toMatch(/Purchaser|Purchase (Labour )?Rate/);
    expect(templateFields("mrp")).toEqual(["item", "pcs", "sale", "supplier", "tag", "note"]);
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
    expect(sheetToRows([names, ["Kada", null, 10, "70"]], "jhewar").rows[0]).toMatchObject({ type: "jhewar", grossWt: 10, purity: 70 });
  });
  it("makes Item and Purity dropdowns from the segment's items and the shop's own", () => {
    const own = ["Kamarband Special", "baby kada"];
    const items = itemChoices("jhewar", own);
    expect(items).toContain("Kamarband Special");
    // the same name twice (any case) is listed once
    expect(items.filter((x) => x.toLowerCase() === "baby kada")).toHaveLength(1);
    const lists = templateSheets("jhewar", own)[3];
    expect(lists.sheet).toBe("Lists");
    const t = templateDropdowns("jhewar", own).files.transform;
    const xml = t["xl/worksheets/sheet{id}.xml"].transform('<worksheet><sheetData><row r="1"/></sheetData><pageMargins/></worksheet>', { sheet: "Zewar" });
    expect(xml).toContain(`<formula1>Lists!$A$2:$A$${items.length + 1}</formula1>`);
    expect(xml).toContain('sqref="A2:A2000"');
    expect(xml).toContain('sqref="D2:D2000"');
    expect(xml.indexOf("</sheetData>")).toBeLessThan(xml.indexOf("<dataValidations"));
    expect(xml.indexOf("<dataValidations")).toBeLessThan(xml.indexOf("<pageMargins"));
    // no suppliers in the list yet: no dropdown, any name can be typed
    expect(xml).not.toContain("$C$");
    const sup = templateDropdowns("jhewar", own, true, ["Ajmer", "Ramesh"]).files.transform["xl/worksheets/sheet{id}.xml"].transform("<worksheet><sheetData/></worksheet>", { sheet: "Zewar" });
    expect(sup).toContain("<formula1>Lists!$C$2:$C$3</formula1>");
    expect(sup).toContain(`sqref="${String.fromCharCode(65 + templateFields("jhewar", true).indexOf("supplier"))}2:`);
    // other sheets are left alone, and Lists is hidden
    expect(t["xl/worksheets/sheet{id}.xml"].transform("<worksheet><sheetData/></worksheet>", { sheet: "Example" })).not.toContain("dataValidations");
    expect(t["xl/workbook.xml"].transform('<sheets><sheet r:id="rId4" sheetId="4" name="Lists"/></sheets>')).toContain('name="Lists" state="hidden"');
  });
  it("reads the owner's purchase rates sheet", () => {
    const [sheet] = ratesSheets([
      { tag: "J-0007", type: "jhewar", category: "Kada", name: "", pcs: 1, netWt: 20, supplierNetWt: null, sellingLabourG: 25, supplier: "", purchaseDate: null, purchaseBillNo: "", byPiece: false },
      { tag: "M-0008", type: "mrp", category: "Ring", name: "", pcs: 4, netWt: 0, supplierNetWt: null, sellingLabourG: null, supplier: "", purchaseDate: null, purchaseBillNo: "", byPiece: true },
    ]);
    expect(sheet.data).toHaveLength(3);
    const head = sheet.data[0].map((c) => (c && typeof c === "object" && "value" in c ? c.value : null)) as string[];
    const at = (n: string) => head.indexOf(n);
    const row = (tag: string, rate: unknown, lab: unknown, price: unknown, supplier: unknown = null, date: unknown = null) => {
      const r: unknown[] = head.map(() => null);
      r[at("Tag")] = tag;
      r[at("Purchase Rate (₹ per g)")] = rate;
      r[at("Purchase Labour Rate (₹ per g)")] = lab;
      r[at("Purchase Price (₹ per pc)")] = price;
      r[at("Supplier")] = supplier;
      r[at("Purchase Date")] = date;
      if (tag === "S-0011") r[at("Purchaser Net Weight (g)")] = 12.5;
      if (tag === "S-0013") r[at("Selling Labour Rate (₹ per g)")] = 30;
      return r as (string | number | null)[];
    };
    const { rows, errors, empty } = sheetToRates([head, row("j-0007", 152, 10, null), row("M-0008", null, null, 450), row("S-0009", null, null, null), row("S-0010", "abc", null, null), row("S-0011", null, null, null, "Ramesh", "5/12/2026"), row("S-0012", null, null, null, null, "32/13/2026"), row("S-0013", 150, null, null)]);
    expect(rows).toEqual([
      { row: 2, tag: "J-0007", purchaseRateKg: 152000, purchaseLabourG: 10, pricePerPc: null, sellingLabourG: null, supplierNetWt: null, supplier: "", purchaseDate: null, purchaseBillNo: "" },
      { row: 3, tag: "M-0008", purchaseRateKg: null, purchaseLabourG: null, pricePerPc: 450, sellingLabourG: null, supplierNetWt: null, supplier: "", purchaseDate: null, purchaseBillNo: "" },
      // only the supplier and date: saved without a rate
      { row: 6, tag: "S-0011", purchaseRateKg: null, purchaseLabourG: null, pricePerPc: null, sellingLabourG: null, supplierNetWt: 12.5, supplier: "Ramesh", purchaseDate: "2026-12-05", purchaseBillNo: "" },
      // purchase labour left empty = keep what the entry has
      { row: 8, tag: "S-0013", purchaseRateKg: 150000, purchaseLabourG: null, pricePerPc: null, sellingLabourG: 30, supplierNetWt: null, supplier: "", purchaseDate: null, purchaseBillNo: "" },
    ]);
    expect(empty).toBe(1);
    expect(errors).toEqual(["Row 5 (S-0010): Purchase Rate is not a number", 'Row 7 (S-0012): Purchase Date "32/13/2026" — write it like 14/12/2026']);
    expect(dateFrom("29/02/2027")).toBe("bad");
    expect(dateFrom("28/02/2027")).toBe("2027-02-28");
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
  it("never uses the supplier's weight in place of the received one", () => {
    // an older template's "Net Weight (g)" is the received weight
    expect(sheetToRows([["Item", "Net Weight (g)"], ["Kada", 9]], "925").rows[0]).toMatchObject({ grossWt: 9, supplierNetWt: null });
    const r = sheetToRows([["Item", "Supplier Net Weight (g)", "Received Net Weight (g)"], ["Kada", 9.5, null], ["Kada", null, 9]], "925");
    expect(r.errors).toEqual(["Row 2: S Net Weight is empty"]);
    expect(r.rows[0]).toMatchObject({ grossWt: 9, supplierNetWt: null });
  });
  it("says which row is wrong", () => {
    const { rows, errors } = sheetToRows([["Type", "Item", "Net Weight"], ["Plastic", "Kada", 5], ["92.5", "Kada", ""], ["MRP", "Cup", ""]]);
    expect(rows).toHaveLength(0);
    expect(errors).toEqual([
      'Row 2: type "Plastic" is not one of the segments (92.5, MRP Jewellery, Gifting, Zewar, 999 Murti, Bartan, Gold Foil, Silver Coin)',
      "Row 3: S Net Weight is empty",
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
