/**
 * Bulk "add stock" from an Excel (.xlsx) sheet (a CSV still reads too). The first row holds the column
 * names (the template's names; a few common other spellings are accepted too).
 */
import { priceMode } from "./billing";
import { findSegment, purityFrom, purityOptions, stockSegments } from "./segments";
import { presetsOf } from "./products";
import type { BillType } from "./billing";

export type ImportField =
  | "type"
  | "item"
  | "design"
  | "pcs"
  | "snet"
  | "net"
  | "purity"
  | "secret"
  | "labour"
  | "supplier"
  | "pdate"
  | "pbill"
  | "prate"
  | "plabour"
  | "pprice"
  | "sale"
  | "tag"
  | "note";

/** the template's columns, in order; the first name is the one the template uses */
export const IMPORT_COLUMNS: { field: ImportField; names: string[]; example: string }[] = [
  { field: "type", names: ["Type", "Category type"], example: "92.5" },
  { field: "item", names: ["Item", "Product", "Category"], example: "Ladies Kada" },
  { field: "design", names: ["Design", "Name", "Name / design"], example: "Plain" },
  { field: "pcs", names: ["Pcs", "Pieces", "Qty", "Quantity"], example: "2" },
  { field: "snet", names: ["Purchaser Net Weight (g)", "Purchaser Net Weight", "Purchaser Net Wt", "Purchaser Weight", "Supplier Net Weight (g)", "Supplier Net Weight", "Supplier Net Wt", "Supplier Weight", "Supplier Wt"], example: "25.700" },
  { field: "net", names: ["S Net Weight (g)", "S Net Weight", "S Net Wt", "S Net", "Stock Net Weight", "Received Net Weight (g)", "Received Net Weight", "Received Net Wt", "Received Weight", "Received Wt", "Net Weight (g)", "Net Weight", "Net Wt", "Net", "Weight"], example: "25.500" },
  { field: "purity", names: ["Purity", "Tunch", "Purity %"], example: "92.5" },
  { field: "secret", names: ["Secret Code", "Code"], example: "K5" },
  { field: "labour", names: ["Selling Labour Rate (₹ per g)", "Selling Labour Rate", "Selling Labour", "Making / Labour (₹ per g)", "Labour", "Making", "Labour Per Gram", "Making Per Gram", "Sil+"], example: "25" },
  { field: "supplier", names: ["Supplier", "Party", "Bought From"], example: "Ramesh Silver" },
  { field: "pdate", names: ["Purchase Date", "Date"], example: "14/12/2026" },
  { field: "pbill", names: ["Purchase Bill No", "Bill No"], example: "A-101" },
  { field: "prate", names: ["Purchase Rate (₹ per g)", "Purchase Rate", "PR", "Purchase Rate Per Gram"], example: "152" },
  { field: "plabour", names: ["Purchase Labour Rate (₹ per g)", "Purchase Labour Rate", "Purchase Labour (₹ per g)", "Purchase Labour", "PL"], example: "10" },
  { field: "pprice", names: ["Purchase Price (₹ per pc)", "Purchase Price", "Cost"], example: "" },
  { field: "sale", names: ["MRP (₹ per pc)", "Sale Price", "MRP", "Selling Price"], example: "" },
  { field: "tag", names: ["Tag", "Tag No", "Barcode"], example: "" },
  { field: "note", names: ["Note", "Remarks"], example: "" },
];

const WEIGHT_NOTES = [
  "S Net Weight = the stock's weight on your own scale, in grams (total of all pieces). The tag, bill and price use this one",
  "Secret Code = your own code, at most 8 letters or numbers. The tag prints it in brackets after the purity, like 60-70 (K5)",
  "Selling Labour Rate = ₹ per gram you sell at (Sil+ on the tag); sale = (bhav + selling labour) × S Net Weight",
];
const OWNER_NOTES = [
  "Purchaser Net Weight = the weight the purchaser gives. Only for your report; it can be filled later",
  "Purchase Rate and Purchase Labour Rate = ₹ per gram you paid. Staff do not see them; they can be filled later",
];

/** what to write in each column, in plain words (the template's "How to fill" sheet and the screen) */
export function templateNotes(segment?: BillType, owner = false): string[] {
  const seg = segment ? findSegment(segment) : undefined;
  if (seg) {
    const m = seg.price;
    return [
      `Every row is ${seg.en}. For another segment, download its own template.`,
      ...(m !== "mrp" ? [...WEIGHT_NOTES, ...(owner ? OWNER_NOTES : []), `Purity: ${purityOptions().map((o) => o.label).join(", ")}`] : []),
      ...(m === "mrp" ? ["MRP = ₹ per piece. Pcs = how many pieces"] : []),
      ...(m === "either" ? ["Sold by weight: fill S Net Weight and Purity, leave MRP empty. Sold at MRP: fill MRP, leave the weight empty"] : []),
      "Supplier = choose from the list. A new supplier? Add it first in the app (Add stock → Suppliers), then download this Excel again",
      owner
        ? "Purchase date and bill no are not needed here: fill them later (Stock page → Download Excel); the supplier will already be there"
        : "Purchase date, bill no and purchase rates are not needed here: the owner fills them later",
      "Tag empty = next tag number automatically",
    ];
  }
  const segs = stockSegments();
  const mrp = segs.filter((x) => x.price === "mrp").map((x) => x.en);
  const either = segs.filter((x) => x.price === "either").map((x) => x.en);
  return [
    `Type: ${segs.map((x) => x.en).join(", ")}`,
    ...WEIGHT_NOTES,
    `Purity: ${purityOptions().map((o) => o.label).join(", ")}`,
    ...OWNER_NOTES,
    `${[...mrp, ...either.map((x) => `${x} sold at MRP`)].join(", ") || "MRP items"}: fill Pcs, Purchase Price and MRP (both ₹ per piece), leave the weight empty`,
    ...(either.length ? [`${either.join(", ")} sold by weight: fill S Net Weight and leave MRP empty`] : []),
    "Tag empty = next tag number automatically",
  ];
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]/g, "");

const NAME_TO_FIELD = new Map<string, ImportField>();
for (const c of IMPORT_COLUMNS) for (const n of c.names) NAME_TO_FIELD.set(key(n), c.field);

export function typeFromText(v: string): BillType | null {
  const k = key(v);
  const own = stockSegments().find((x) => k !== "" && (key(x.en) === k || key(x.id) === k || (x.hi && x.hi.replace(/\s/g, "") === v.replace(/\s/g, ""))));
  if (own) return own.id;
  if (k === "" || k === "925" || k === "sterling" || k === "925sterling" || k === "silver925") return "925";
  if (k.startsWith("gift") || k === "germansilver" || k === "frame" || k === "frames") return "gifting";
  if (k === "jhewar" || k === "jewar" || k === "zewar" || k === "zewarjewellery") return "jhewar";
  if (k.startsWith("mrp")) return "mrp";
  if (k.includes("murti") || k === "999" || k === "999murti") return "murti";
  if (k.startsWith("bartan") || k.startsWith("bartun")) return "bartan";
  if (k.startsWith("gold")) return "gold";
  if (k.includes("coin")) return "coin";
  return null;
}

export { purityFrom };

type Cell = string | number | boolean | Date | null | undefined;

const text = (c: Cell) => (c == null ? "" : c instanceof Date ? c.toISOString().slice(0, 10) : String(c).trim());

/** "₹2,60,000" → 260000; empty → null */
export function numberFrom(c: Cell): number | null {
  if (typeof c === "number") return Number.isFinite(c) ? c : null;
  const s = text(c).replace(/[₹,\s]/g, "").replace(/\/(kg|g|pc)$/i, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/** 14/12/2026, 14-12-2026, 2026-12-14 or an Excel date → "2026-12-14" */
export function dateFrom(c: Cell): string | null {
  if (c instanceof Date) return Number.isNaN(c.getTime()) ? null : c.toISOString().slice(0, 10);
  const s = text(c);
  if (!s) return null;
  // a real calendar day only (no 32/13/2026)
  const ymd = (y: string, mo: string, d: string) => {
    const out = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
    const t = new Date(`${out}T00:00:00Z`);
    return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === out ? out : "bad";
  };
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return ymd(m[1], m[2], m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(s);
  if (m) return ymd(m[3].length === 2 ? `20${m[3]}` : m[3], m[2], m[1]);
  return "bad";
}

/** a small CSV reader: quotes, commas inside quotes, CRLF, a leading BOM */
export function parseCsv(input: string): string[][] {
  const s = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** one sheet row, ready for the server; `row` is the sheet's row number */
export type ImportRow = {
  row: number;
  type: BillType;
  category: string;
  name: string;
  pcs: number;
  grossWt: number;
  lessWt: number;
  /** purchaser net weight: a record for the owner's report */
  supplierNetWt: number | null;
  purity: number;
  secretCode: string;
  labourType: "per_gram" | "fixed";
  labour: number;
  stoneCharge: number;
  supplier: string;
  purchaseDate: string | null;
  purchaseBillNo: string;
  purchaseRateKg: number | null;
  purchaseLabourG: number | null;
  purchasePrice: number | null;
  purchasePriceManual: boolean;
  fixedSalePrice: number | null;
  tag: string;
  tagAuto: boolean;
  note: string;
};

export type ImportResult = { rows: ImportRow[]; errors: string[]; unknownColumns: string[] };

const r2 = (n: number) => Math.round(n * 100) / 100;

/** turns the sheet into stock rows; errors say which row and what to fix */
export function sheetToRows(table: Cell[][], segment?: BillType): ImportResult {
  const errors: string[] = [];
  const start = table.findIndex((r) => r.some((c) => text(c) !== ""));
  if (start < 0) return { rows: [], errors: ["The file is empty."], unknownColumns: [] };

  const header = table[start].map((c) => text(c));
  const col = new Map<ImportField, number>();
  const unknownColumns: string[] = [];
  header.forEach((h, i) => {
    if (!h) return;
    const f = NAME_TO_FIELD.get(key(h));
    if (f && !col.has(f)) col.set(f, i);
    else if (!f) unknownColumns.push(h);
  });
  if (!col.has("item")) return { rows: [], errors: ['No "Item" column. Download the template and keep its first row.'], unknownColumns };

  const rows: ImportRow[] = [];
  for (let r = start + 1; r < table.length; r++) {
    const line = table[r];
    const get = (f: ImportField): Cell => (col.has(f) ? line[col.get(f)!] : null);
    if (!line.some((c) => text(c) !== "")) continue;
    const at = `Row ${r + 1}`;
    const bad = (msg: string) => errors.push(`${at}: ${msg}`);

    // a segment's own template has no Type column: its rows are all of that segment
    const typeText = text(get("type"));
    const type = typeText || !segment ? typeFromText(typeText) : segment;
    if (!type) {
      bad(`type "${text(get("type"))}" is not one of the segments (${stockSegments().map((x) => x.en).join(", ")})`);
      continue;
    }
    const category = text(get("item"));
    if (!category) {
      bad("Item is empty");
      continue;
    }
    const nums: Record<"pcs" | "snet" | "net" | "purity" | "labour" | "prate" | "plabour" | "pprice" | "sale", number | null> = {
      pcs: numberFrom(get("pcs")),
      snet: numberFrom(get("snet")),
      net: numberFrom(get("net")),
      purity: purityFrom(text(get("purity"))),
      labour: numberFrom(get("labour")),
      prate: numberFrom(get("prate")),
      plabour: numberFrom(get("plabour")),
      pprice: numberFrom(get("pprice")),
      sale: numberFrom(get("sale")),
    };
    const nan = Object.entries(nums).find(([, v]) => Number.isNaN(v) || (v != null && v < 0));
    if (nan) {
      bad(`${IMPORT_COLUMNS.find((c) => c.field === nan[0])!.names[0]} is not a number`);
      continue;
    }
    const pcs = Math.round(nums.pcs ?? 1);
    if (pcs < 1) {
      bad("Pcs must be 1 or more");
      continue;
    }
    const pdate = dateFrom(get("pdate"));
    if (pdate === "bad") {
      bad(`Purchase Date "${text(get("pdate"))}" — write it like 14/12/2026`);
      continue;
    }
    const tag = text(get("tag")).toUpperCase();
    const base = {
      row: r + 1,
      type,
      category,
      name: text(get("design")),
      pcs,
      lessWt: 0,
      stoneCharge: 0,
      supplier: text(get("supplier")),
      purchaseDate: pdate,
      purchaseBillNo: text(get("pbill")),
      tag,
      tagAuto: !tag,
      note: text(get("note")),
    };

    // MRP segments, and a 999 murti given a sale price but no weight, are counted by pieces
    if (priceMode(type) === "mrp" || (priceMode(type) === "either" && !(nums.net && nums.net > 0) && nums.sale)) {
      // prices per piece; counted by pieces
      if (!nums.sale || nums.sale <= 0) {
        bad("this row is sold at MRP: it needs the MRP (₹ per pc)");
        continue;
      }
      const total = r2(nums.sale * pcs);
      const cost = nums.pprice && nums.pprice > 0 ? r2(nums.pprice * pcs) : null;
      rows.push({
        ...base,
        grossWt: 0,
        supplierNetWt: null,
        purity: nums.purity && nums.purity > 0 ? nums.purity : 100,
        secretCode: "",
        labourType: "fixed",
        labour: total,
        purchaseRateKg: null,
        purchaseLabourG: null,
        purchasePrice: cost,
        purchasePriceManual: cost != null,
        fixedSalePrice: total,
      });
      continue;
    }

    if (!nums.net || nums.net <= 0) {
      bad("S Net Weight is empty");
      continue;
    }
    const purity = nums.purity ?? (type === "925" ? 92.5 : type === "murti" || type === "coin" ? 99.9 : null);
    if (!purity || purity > 100) {
      bad("Purity is empty or over 100");
      continue;
    }
    const secretCode = text(get("secret"));
    if (secretCode.length > 8) {
      bad("Secret Code can be 8 letters at most");
      continue;
    }
    rows.push({
      ...base,
      secretCode,
      grossWt: nums.net,
      supplierNetWt: nums.snet && nums.snet > 0 ? nums.snet : null,
      purity,
      labourType: "per_gram",
      labour: nums.labour ?? 0,
      // per gram (152) or per kg (1,52,000): a silver or gold rate per gram stays under 20,000
      purchaseRateKg: nums.prate && nums.prate > 0 ? (nums.prate > 20_000 ? nums.prate : r2(nums.prate * 1000)) : null,
      purchaseLabourG: nums.plabour ?? null,
      purchasePrice: nums.pprice && nums.pprice > 0 ? nums.pprice : null,
      purchasePriceManual: Boolean(nums.pprice && nums.pprice > 0),
      fixedSalePrice: null,
    });
  }
  if (!rows.length && !errors.length) errors.push("No stock rows under the column names.");
  return { rows, errors, unknownColumns };
}


type TemplateCell = string | number | null;

/** the columns of one segment's stock template; no Type column. Only the owner's has the purchaser weight and purchase rates */
export function templateFields(segment: BillType, owner = false): ImportField[] {
  const m = priceMode(segment);
  const weight: ImportField[] = owner ? ["snet", "net", "purity", "secret", "prate", "plabour", "labour"] : ["net", "purity", "secret", "labour"];
  return [
    "item",
    "pcs",
    ...(m === "mrp" ? [] : weight),
    ...(m === "mrp" || m === "either" ? (["sale"] as ImportField[]) : []),
    "supplier",
    "tag",
    "note",
  ];
}

const colName = (f: ImportField) => IMPORT_COLUMNS.find((c) => c.field === f)!.names[0];

/** an Excel sheet name: at most 31 letters, none of : \ / ? * [ ] */
const sheetName = (s: string) => s.replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31) || "Stock";

/** the segment a filled template belongs to, from its first sheet's name ("Zewar" → jhewar) */
export function segmentFromSheet(name: string): BillType | null {
  const k = key(name);
  if (!k || k === "stock") return null;
  return stockSegments().find((x) => key(sheetName(x.en)) === k || key(x.id) === k)?.id ?? null;
}

/** example rows for a segment's template: by weight, and (MRP / either) at MRP */
function exampleRows(segment: BillType): Record<ImportField, string | number>[] {
  const m = priceMode(segment);
  const presets = presetsOf(segment);
  const item = (i: number, fallback: string) => presets[i]?.en ?? fallback;
  const base = { type: "", design: "", supplier: "Ramesh Silver", pdate: "14/12/2026", pbill: "A-101", prate: "", plabour: "", pprice: "", tag: "", note: "" };
  const byWeight = {
    ...base,
    item: item(0, "Ladies Kada"),
    design: "Plain",
    pcs: 2,
    snet: 25.7,
    net: 25.5,
    purity: segment === "925" ? "92.5" : (purityOptions()[0]?.label ?? "92.5"),
    secret: "K5",
    prate: 152,
    plabour: 10,
    labour: 25,
    sale: "",
  };
  const atMrp = { ...base, item: item(m === "either" ? 1 : 0, "Payal"), pcs: 10, snet: "", net: "", purity: "", secret: "", prate: "", plabour: "", labour: "", sale: 799, supplier: "Delhi Traders", pbill: "" };
  return m === "mrp" ? [atMrp, { ...atMrp, item: item(1, "Ring"), pcs: 5, sale: 499 }] : m === "either" ? [byWeight, atMrp] : [byWeight, { ...byWeight, item: item(1, "Payal"), design: "", pcs: 1, snet: 48.4, net: 48.25, labour: 20 }];
}

const cellOf = (v: string | number): TemplateCell => (v === "" ? null : v);
const headCell = (value: string) => ({ value, type: String, fontWeight: "bold" as const, backgroundColor: "#E8EAF6", wrap: true, alignVertical: "center" as const, height: 32 });

/** the hidden sheet that holds the dropdown choices */
export const LISTS_SHEET = "Lists";

/** the segment's item names for the Item dropdown: ready-made ones, then the shop's own */
export function itemChoices(segment: BillType, own: string[] = []): string[] {
  const out: string[] = [];
  for (const n of [...presetsOf(segment).map((p) => p.en), ...own]) {
    const v = n.trim();
    if (v && !out.some((x) => x.toLowerCase() === v.toLowerCase())) out.push(v);
  }
  return out;
}

/**
 * One segment's Excel template: sheet 1 (named after the segment) to fill, with only the column names,
 * sheet 2 "Example" filled in, sheet 3 "How to fill", and a hidden "Lists" sheet for the dropdowns.
 * Only sheet 1 is read back. Write it with `{ features: [templateDropdowns(segment, own, owner, suppliers)] }`.
 */
export function templateSheets(segment: BillType, own: string[] = [], owner = false, suppliers: string[] = []) {
  const seg = findSegment(segment);
  const fields = templateFields(segment, owner);
  const head = fields.map((f) => headCell(colName(f)));
  const columns = fields.map((f) => ({ width: Math.max(12, Math.min(26, colName(f).length + 2)) }));
  const help: TemplateCell[][] = [
    [`How to fill the ${seg?.en ?? "stock"} sheet`],
    [null],
    ...templateNotes(segment, owner).map((n) => ["• " + n]),
    ["• Item, Purity and Supplier: click the cell and choose from its list (the small arrow). A new item? The owner adds it in Settings first."],
    ["• One row = one stock entry = one tag. Keep the first row (column names) and the sheet name as they are."],
    ["• See the Example sheet. Then save the file and choose it in the app."],
  ];
  const items = itemChoices(segment, own);
  const purity = purityOptions().map((o) => o.label);
  const lists: TemplateCell[][] = [["Items", "Purity", "Suppliers"]];
  for (let i = 0; i < Math.max(items.length, purity.length, suppliers.length); i++) lists.push([items[i] ?? null, purity[i] ?? null, suppliers[i] ?? null]);
  return [
    { sheet: sheetName(seg?.en ?? "Stock"), data: [head], columns, stickyRowsCount: 1 },
    { sheet: "Example", data: [head, ...exampleRows(segment).map((r) => fields.map((f) => cellOf(r[f])))], columns, stickyRowsCount: 1 },
    { sheet: "How to fill", data: help, columns: [{ width: 110 }] },
    { sheet: LISTS_SHEET, data: lists.map((r) => r.map((v) => (v == null ? null : { value: String(v), type: String }))), columns: [{ width: 30 }, { width: 12 }, { width: 30 }] },
  ];
}

const colLetter = (i: number) => String.fromCharCode(65 + i);
const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Excel dropdowns for a segment's template: Item, Purity and Supplier choose from the hidden Lists sheet */
export function templateDropdowns(segment: BillType, own: string[] = [], owner = false, suppliers: string[] = []) {
  const seg = findSegment(segment);
  const fillSheet = sheetName(seg?.en ?? "Stock");
  const fields = templateFields(segment, owner);
  const items = itemChoices(segment, own).length;
  const purity = purityOptions().length;
  const rule = (field: ImportField, listCol: string, n: number, title: string, error: string) => {
    const i = fields.indexOf(field);
    if (i < 0 || n === 0) return "";
    const ref = `${colLetter(i)}2:${colLetter(i)}2000`;
    return (
      `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="${xmlEscape(title)}" error="${xmlEscape(error)}" sqref="${ref}">` +
      `<formula1>${LISTS_SHEET}!$${listCol}$2:$${listCol}$${n + 1}</formula1></dataValidation>`
    );
  };
  const rules = [
    rule("item", "A", items, "Choose the item", "Choose the item from the list. A new item? The owner adds it in Settings first."),
    rule("purity", "B", purity, "Choose the purity", "Choose the purity from the list."),
    rule("supplier", "C", suppliers.length, "Choose the supplier", "Choose the supplier from the list. A new supplier? Add it in the app first: Add stock, Suppliers."),
  ].filter(Boolean);
  return {
    files: {
      transform: {
        "xl/worksheets/sheet{id}.xml": {
          transform: (xml: string, options: { sheet?: string }) => {
            if (options?.sheet !== fillSheet || !rules.length || xml.includes("<dataValidations")) return xml;
            const markup = `<dataValidations count="${rules.length}">${rules.join("")}</dataValidations>`;
            // dataValidations comes after sheetData (and mergeCells), before pageMargins and the rest
            const after = ["</mergeCells>", "</sheetData>", "<sheetData/>"].find((m) => xml.includes(m));
            return after ? xml.replace(after, after + markup) : xml;
          },
        },
        "xl/workbook.xml": {
          // the Lists sheet stays out of the way
          transform: (xml: string) => xml.replace(new RegExp(`<sheet ([^>]*?)name="${LISTS_SHEET}"`), `<sheet $1name="${LISTS_SHEET}" state="hidden"`),
        },
      },
    },
  };
}

/** a segment template's example rows under its column names (tests read it back like a filled sheet) */
export function templateTable(segment: BillType, owner = false): TemplateCell[][] {
  const fields = templateFields(segment, owner);
  return [fields.map(colName), ...exampleRows(segment).map((r) => fields.map((f) => cellOf(r[f])))];
}

/* ---------- the owner's "Purchase rates" sheet: stock still without its purchase details ---------- */

export const RATES_SHEET = "Purchase rates";

/** one stock entry without a purchase cost or supplier, as the owner's sheet lists it */
export type RateItem = {
  tag: string;
  type: BillType;
  category: string;
  name: string;
  pcs: number;
  netWt: number;
  supplierNetWt: number | null;
  /** selling labour now, ₹ per gram (null: not per gram) */
  sellingLabourG: number | null;
  supplier: string;
  purchaseDate: string | null;
  purchaseBillNo: string;
  /** counted by pieces (MRP): fill the price per piece, else the rate per gram */
  byPiece: boolean;
};

type RateField = "tag" | "seg" | "item" | "design" | "pcs" | "net" | "snet" | "supplier" | "pdate" | "pbill" | "prate" | "plabour" | "slabour" | "pprice";
const RATE_COLUMNS: { field: RateField; name: string; fill?: boolean }[] = [
  { field: "tag", name: "Tag" },
  { field: "seg", name: "Segment" },
  { field: "item", name: "Item" },
  { field: "design", name: "Design" },
  { field: "pcs", name: "Pcs" },
  { field: "net", name: "S Net Weight (g)" },
  { field: "snet", name: "Purchaser Net Weight (g)", fill: true },
  { field: "supplier", name: "Supplier", fill: true },
  { field: "pdate", name: "Purchase Date", fill: true },
  { field: "pbill", name: "Purchase Bill No", fill: true },
  { field: "prate", name: "Purchase Rate (₹ per g)", fill: true },
  { field: "plabour", name: "Purchase Labour Rate (₹ per g)", fill: true },
  { field: "slabour", name: "Selling Labour Rate (₹ per g)", fill: true },
  { field: "pprice", name: "Purchase Price (₹ per pc)", fill: true },
];

/** the owner's Excel: every listed tag with empty purchase columns; the ones that do not apply are grey */
export function ratesSheets(list: RateItem[]) {
  const head = RATE_COLUMNS.map((c) => ({ ...headCell(c.name), ...(c.fill ? { backgroundColor: "#FFF3C4" } : {}) }));
  const grey = { value: undefined, type: String, backgroundColor: "#E5E5E5" };
  const rows = list.map((it) => {
    const values: Record<RateField, string | number | null> = {
      tag: it.tag,
      seg: findSegment(it.type)?.en ?? it.type,
      item: it.category,
      design: it.name || null,
      pcs: it.pcs,
      net: it.byPiece ? null : it.netWt,
      snet: it.byPiece ? null : it.supplierNetWt,
      supplier: it.supplier || null,
      pdate: it.purchaseDate ? it.purchaseDate.split("-").reverse().join("/") : null,
      pbill: it.purchaseBillNo || null,
      prate: null,
      plabour: null,
      slabour: it.sellingLabourG || null,
      pprice: null,
    };
    return RATE_COLUMNS.map((c) => {
      const off = (it.byPiece && (c.field === "prate" || c.field === "plabour" || c.field === "slabour" || c.field === "snet")) || (!it.byPiece && c.field === "pprice");
      if (off) return grey;
      const v = values[c.field];
      if (v == null) return null;
      return typeof v === "number" ? { value: v, type: Number } : { value: v, type: String };
    });
  });
  const columns = RATE_COLUMNS.map((c) => ({ width: Math.max(10, Math.min(26, c.name.length + 2)) }));
  const help: TemplateCell[][] = [
    ["How to fill the purchase rates"],
    [null],
    ["• Each row is one tag whose purchase details are not filled yet. Fill only the yellow columns."],
    ["• Supplier, Purchase Date (like 14/12/2026) and Purchase Bill No: fill what you know."],
    ["• Purchaser Net Weight: the weight the purchaser gives, only for your report. The cost is counted on the S Net Weight."],
    ["• Sold by weight: Purchase Rate and Purchase Labour Rate, both ₹ per gram (like 152 and 10)."],
    ["• Selling Labour Rate: ₹ per gram you sell at (Sil+ on the tag). If it is already there, change it only if you want; then print the tag again."],
    ["• Sold at MRP: Purchase Price, ₹ per piece."],
    ["• Leave a row empty if you do not know it yet; it stays on the list for next time."],
    ["• Do not change the Tag column. Save the file and choose it in the app (Stock → Purchase rates)."],
  ];
  return [
    { sheet: RATES_SHEET, data: [head, ...rows], columns, stickyRowsCount: 1 },
    { sheet: "How to fill", data: help, columns: [{ width: 100 }] },
  ];
}

/** one filled row of the owner's sheet; rates are ₹ per kg like the rest of the app */
export type RateRow = {
  row: number;
  tag: string;
  purchaseRateKg: number | null;
  /** null = keep what the entry has */
  purchaseLabourG: number | null;
  pricePerPc: number | null;
  /** empty = keep */
  supplierNetWt: number | null;
  sellingLabourG: number | null;
  /** empty = keep what the entry already has */
  supplier: string;
  purchaseDate: string | null;
  purchaseBillNo: string;
};

const RATE_NAMES = new Map<string, RateField>([
  ...RATE_COLUMNS.map((c) => [key(c.name), c.field] as [string, RateField]),
  [key("Tag No"), "tag"],
  [key("Purchase Rate"), "prate"],
  [key("PR"), "prate"],
  [key("Purchase Labour"), "plabour"],
  [key("Purchase Price"), "pprice"],
  [key("Purchaser Net Weight"), "snet"],
  [key("Supplier Net Weight (g)"), "snet"],
  [key("Supplier Net Weight"), "snet"],
  [key("Purchase Labour Rate"), "plabour"],
  [key("Purchase Labour (₹ per g)"), "plabour"],
  [key("Selling Labour Rate"), "slabour"],
  [key("Selling Labour"), "slabour"],
  [key("Party"), "supplier"],
  [key("Date"), "pdate"],
  [key("Bill No"), "pbill"],
]);

/** reads the owner's filled sheet; rows left empty are only counted */
export function sheetToRates(table: Cell[][]): { rows: RateRow[]; errors: string[]; empty: number } {
  const start = table.findIndex((r) => r.some((c) => text(c) !== ""));
  if (start < 0) return { rows: [], errors: ["The file is empty."], empty: 0 };
  const col = new Map<RateField, number>();
  table[start].forEach((h, i) => {
    const f = RATE_NAMES.get(key(text(h)));
    if (f && !col.has(f)) col.set(f, i);
  });
  if (!col.has("tag") || !(col.has("prate") || col.has("pprice"))) {
    return { rows: [], errors: ["This is not the purchase rates file. Download it from Stock → Purchase rates."], empty: 0 };
  }
  const rows: RateRow[] = [];
  const errors: string[] = [];
  let empty = 0;
  const seen = new Set<string>();
  for (let r = start + 1; r < table.length; r++) {
    const line = table[r];
    const get = (f: RateField): Cell => (col.has(f) ? line[col.get(f)!] : null);
    const tag = text(get("tag")).toUpperCase();
    if (!tag) continue;
    const at = `Row ${r + 1} (${tag})`;
    const rate = numberFrom(get("prate"));
    const lab = numberFrom(get("plabour"));
    const price = numberFrom(get("pprice"));
    const snet = numberFrom(get("snet"));
    const sell = numberFrom(get("slabour"));
    const wrong = ([["Purchase Rate", rate], ["Purchase Labour Rate", lab], ["Selling Labour Rate", sell], ["Purchase Price", price], ["Purchaser Net Weight", snet]] as const).find(([, v]) => Number.isNaN(v) || (v != null && v < 0));
    if (wrong) {
      errors.push(`${at}: ${wrong[0]} is not a number`);
      continue;
    }
    const pdate = dateFrom(get("pdate"));
    if (pdate === "bad") {
      errors.push(`${at}: Purchase Date "${text(get("pdate"))}" — write it like 14/12/2026`);
      continue;
    }
    if (lab && lab > 0 && !(rate && rate > 0)) {
      errors.push(`${at}: Purchase Labour Rate is filled but the Purchase Rate is empty`);
      continue;
    }
    const supplier = text(get("supplier"));
    const pbill = text(get("pbill"));
    if (!(rate && rate > 0) && !(price && price > 0) && !(snet && snet > 0) && !(sell && sell > 0) && !supplier && !pdate && !pbill) {
      empty++;
      continue;
    }
    if (seen.has(tag)) {
      errors.push(`${at}: this tag is in the file twice`);
      continue;
    }
    seen.add(tag);
    rows.push({
      row: r + 1,
      tag,
      // per gram (152) or per kg (1,52,000), like the stock sheet
      purchaseRateKg: rate && rate > 0 ? (rate > 20_000 ? rate : r2(rate * 1000)) : null,
      purchaseLabourG: rate && rate > 0 ? lab : null,
      pricePerPc: price && price > 0 ? price : null,
      supplierNetWt: snet && snet > 0 ? snet : null,
      sellingLabourG: sell && sell > 0 ? sell : null,
      supplier,
      purchaseDate: pdate,
      purchaseBillNo: pbill,
    });
  }
  return { rows, errors, empty };
}
