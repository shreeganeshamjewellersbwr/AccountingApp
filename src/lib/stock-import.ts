/**
 * Bulk "add stock" from an Excel (.xlsx) sheet (a CSV still reads too). The first row holds the column
 * names (the template's names; a few common other spellings are accepted too).
 */
import { priceMode } from "./billing";
import { purityFrom, purityOptions, stockSegments } from "./segments";
import type { BillType } from "./billing";

export type ImportField =
  | "type"
  | "item"
  | "design"
  | "pcs"
  | "net"
  | "purity"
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
  { field: "net", names: ["Net Weight (g)", "Net Weight", "Net Wt", "Net", "Weight"], example: "25.500" },
  { field: "purity", names: ["Purity", "Tunch", "Purity %"], example: "92.5" },
  { field: "labour", names: ["Making / Labour (₹ per g)", "Labour", "Making", "Labour Per Gram", "Making Per Gram", "Sil+"], example: "25" },
  { field: "supplier", names: ["Supplier", "Party", "Bought From"], example: "Ramesh Silver" },
  { field: "pdate", names: ["Purchase Date", "Date"], example: "14/12/2026" },
  { field: "pbill", names: ["Purchase Bill No", "Bill No"], example: "A-101" },
  { field: "prate", names: ["Purchase Rate (₹ per g)", "Purchase Rate", "PR", "Purchase Rate Per Gram"], example: "152" },
  { field: "plabour", names: ["Purchase Labour (₹ per g)", "Purchase Labour", "PL"], example: "10" },
  { field: "pprice", names: ["Purchase Price (₹ per pc)", "Purchase Price", "Cost"], example: "" },
  { field: "sale", names: ["MRP (₹ per pc)", "Sale Price", "MRP", "Selling Price"], example: "" },
  { field: "tag", names: ["Tag", "Tag No", "Barcode"], example: "" },
  { field: "note", names: ["Note", "Remarks"], example: "" },
];

/** what to write in each column, in plain words (the template's "How to fill" sheet and the screen) */
export function templateNotes(): string[] {
  const segs = stockSegments();
  const mrp = segs.filter((x) => x.price === "mrp").map((x) => x.en);
  const either = segs.filter((x) => x.price === "either").map((x) => x.en);
  return [
    `Type: ${segs.map((x) => x.en).join(", ")}`,
    "Net Weight in grams (total of all pieces). Making / Labour = ₹ per gram; sale = (bhav + making) × weight",
    `Purity: ${purityOptions().map((o) => o.label).join(", ")}`,
    "Purchase Rate and Purchase Labour = ₹ per gram",
    `${[...mrp, ...either.map((x) => `${x} sold at MRP`)].join(", ") || "MRP items"}: fill Pcs, Purchase Price and MRP (both ₹ per piece), leave the weight empty`,
    ...(either.length ? [`${either.join(", ")} sold by weight: fill Net Weight and leave MRP empty`] : []),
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
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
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
  purity: number;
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
export function sheetToRows(table: Cell[][]): ImportResult {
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

    const type = typeFromText(text(get("type")));
    if (!type) {
      bad(`type "${text(get("type"))}" is not one of the segments (${stockSegments().map((x) => x.en).join(", ")})`);
      continue;
    }
    const category = text(get("item"));
    if (!category) {
      bad("Item is empty");
      continue;
    }
    const nums: Record<"pcs" | "net" | "purity" | "labour" | "prate" | "plabour" | "pprice" | "sale", number | null> = {
      pcs: numberFrom(get("pcs")),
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
        purity: nums.purity && nums.purity > 0 ? nums.purity : 100,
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
      bad("Net Weight is empty");
      continue;
    }
    const purity = nums.purity ?? (type === "925" ? 92.5 : type === "murti" || type === "coin" ? 99.9 : null);
    if (!purity || purity > 100) {
      bad("Purity is empty or over 100");
      continue;
    }
    rows.push({
      ...base,
      grossWt: nums.net,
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

/** example rows: a 92.5 item by weight and an MRP item by pieces */
function exampleRows(): (string | number)[][] {
  const segs = stockSegments();
  const weight = segs.find((x) => x.price === "weight")?.en ?? "92.5";
  const mrp = segs.find((x) => x.price === "mrp")?.en ?? "MRP Jewellery";
  const pick = (f: ImportField, w: string | number, m: string | number) => (f === "type" ? [weight, mrp] : [w, m]);
  const ex: Record<ImportField, [string | number, string | number]> = {
    type: ["", ""],
    item: ["Ladies Kada", "Payal"],
    design: ["Plain", ""],
    pcs: [2, 10],
    net: [25.5, ""],
    purity: ["92.5", ""],
    labour: [25, ""],
    supplier: ["Ramesh Silver", "Delhi Traders"],
    pdate: ["14/12/2026", "14/12/2026"],
    pbill: ["A-101", ""],
    prate: [152, ""],
    plabour: [10, ""],
    pprice: ["", 450],
    sale: ["", 799],
    tag: ["", ""],
    note: ["", ""],
  };
  const out: (string | number)[][] = [[], []];
  for (const c of IMPORT_COLUMNS) {
    const [w, m] = pick(c.field, ex[c.field][0], ex[c.field][1]);
    out[0].push(w);
    out[1].push(m);
  }
  return out;
}

const cellOf = (v: string | number): TemplateCell => (v === "" ? null : v);

/**
 * The Excel template: sheet 1 "Stock" to fill (the column names, nothing else),
 * sheet 2 "Example" filled in, sheet 3 "How to fill". Only sheet 1 is read back.
 */
export function templateSheets() {
  const head = IMPORT_COLUMNS.map((c) => ({ value: c.names[0], type: String, fontWeight: "bold" as const, backgroundColor: "#E8EAF6", wrap: true, alignVertical: "center" as const, height: 32 }));
  const columns = IMPORT_COLUMNS.map((c) => ({ width: Math.max(12, Math.min(26, c.names[0].length + 2)) }));
  const help: TemplateCell[][] = [
    ["How to fill the Stock sheet"],
    [null],
    ...templateNotes().map((n) => ["• " + n]),
    ["• One row = one stock entry = one tag. Keep the first row (column names) as it is."],
    ["• See the Example sheet. Then save the file and choose it in the app."],
  ];
  return [
    { sheet: "Stock", data: [head], columns, stickyRowsCount: 1 },
    { sheet: "Example", data: [head, ...exampleRows().map((r) => r.map(cellOf))], columns, stickyRowsCount: 1 },
    { sheet: "How to fill", data: help, columns: [{ width: 110 }] },
  ];
}

/** the template's two example rows under its column names (tests read it back like a filled sheet) */
export function templateTable(): (string | number | null)[][] {
  return [IMPORT_COLUMNS.map((c) => c.names[0]), ...exampleRows().map((r) => r.map((v) => (v === "" ? null : v)))];
}
