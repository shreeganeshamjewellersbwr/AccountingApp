import {
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* Weights: grams, 3 decimals. Money: rupees (stored with 2 decimals, shown rounded). */
const wt = (name: string) => numeric(name, { precision: 10, scale: 3, mode: "number" });
const money = (name: string) => numeric(name, { precision: 12, scale: 2, mode: "number" });
const pct = (name: string) => numeric(name, { precision: 5, scale: 2, mode: "number" });

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (v) => (Buffer.isBuffer(v) ? v : Buffer.from(v)),
});

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/* ───────────── settings: exactly one row (id = 1) ───────────── */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  shopName: text("shop_name").notNull().default("Shree Ganesham Jewellers"),
  address: text("address").notNull().default("Near Rathi Ji Ki Haveli, S. Ostwal Square, Beawar"),
  mobile: text("mobile").notNull().default(""),
  footer: text("footer").notNull().default("Thank you, visit again"),
  /** language of printed bills and labels: 'en' | 'hi' */
  printLang: text("print_lang").notNull().default("en"),
  tagPrefix: text("tag_prefix").notNull().default("SG-"),
  tagSeq: integer("tag_seq").notNull().default(1),
  billSeq: integer("bill_seq").notNull().default(1),
  defaultPurity: pct("default_purity").notNull().default(92.5),
  defaultLabourType: text("default_labour_type").notNull().default("per_gram"),
  defaultLabour: money("default_labour").notNull().default(0),
  /** 'fine' = silver priced on net × tunch (spec default); 'net' = priced on net weight */
  pricingBasis: text("pricing_basis").notNull().default("fine"),
  paperSize: text("paper_size").notNull().default("58"),
  labelTemplate: text("label_template").notNull().default("tag2"),
  /** secret price code: 10 letters for digits 1-9,0 (owner only; empty = plain digits) */
  priceCode: text("price_code").notNull().default(""),
  /** India import duty % added to the international silver price for the live estimate */
  importDuty: pct("import_duty").notNull().default(15),
  extraCategories: jsonb("extra_categories").$type<string[]>().notNull().default([]),
  /** purity choices shown when adding stock (label only; a range keeps its middle value) */
  purityOptions: jsonb("purity_options").$type<{ value: number; label: string }[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────────── users: PIN login, owner / staff ───────────── */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull().default("staff"), // owner | staff
  pinHash: text("pin_hash").notNull(),
  active: boolean("active").notNull().default(true),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  sessionVersion: integer("session_version").notNull().default(1),
  /** app language for this user: 'en' | 'hi' */
  lang: text("lang").notNull().default("en"),
  createdAt: createdAt(),
});

/* ───────────── rates: one ₹/kg (999 silver) per date ───────────── */
export const rates = pgTable("rates", {
  rateDate: date("rate_date").primaryKey(),
  rateKg: money("rate_kg").notNull(),
  createdBy: text("created_by"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────────── live market silver: one row per IST day ─────────────
   International 999 silver in ₹/kg (before Indian duty), sampled from the public
   feed at most every ~20 s. Gives "since this morning", high and low. */
export const silverDays = pgTable("silver_days", {
  day: date("day").primaryKey(),
  openKg: money("open_kg").notNull(),
  highKg: money("high_kg").notNull(),
  lowKg: money("low_kg").notNull(),
  lastKg: money("last_kg").notNull(),
  usdOz: numeric("usd_oz", { precision: 10, scale: 3, mode: "number" }).notNull(),
  usdInr: numeric("usd_inr", { precision: 10, scale: 4, mode: "number" }).notNull(),
  sourceAt: timestamp("source_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────────── items: one row per physical piece ───────────── */
export const items = pgTable(
  "items",
  {
    id: serial("id").primaryKey(),
    tag: text("tag").notNull().unique(),
    /** bill type this stock belongs to: 925 | gifting | jhewar | mrp | gold */
    type: text("type").notNull().default("925"),
    /** the item (product) name, as in that type's product list */
    category: text("category").notNull(),
    name: text("name").notNull().default(""),
    pcs: integer("pcs").notNull().default(1),
    size: text("size").notNull().default(""),
    grossWt: wt("gross_wt").notNull(),
    lessWt: wt("less_wt").notNull().default(0),
    /** S net weight (the shop's own scale): every calculation, tag and bill uses this one */
    netWt: wt("net_wt").notNull(),
    /** purchaser net weight (what the supplier says): owner only, for the reports, never used in a price or cost */
    supplierNetWt: wt("supplier_net_wt"),
    purity: pct("purity").notNull(),
    /** the shop's own secret code, printed on the tag in brackets after the purity: "60-70 (K5)" */
    secretCode: text("secret_code").notNull().default(""),
    fineWt: wt("fine_wt").notNull(),
    labourType: text("labour_type").notNull().default("per_gram"), // per_gram | fixed
    labour: money("labour").notNull().default(0),
    stoneCharge: money("stone_charge").notNull().default(0),
    supplier: text("supplier").notNull().default(""),
    purchaseDate: date("purchase_date"),
    purchaseBillNo: text("purchase_bill_no").notNull().default(""),
    purchaseRateKg: money("purchase_rate_kg"),
    purchaseLabourG: money("purchase_labour_g"),
    purchasePrice: money("purchase_price"),
    purchasePriceManual: boolean("purchase_price_manual").notNull().default(false),
    fixedSalePrice: money("fixed_sale_price"),
    note: text("note").notNull().default(""),
    photoUrl: text("photo_url"),
    thumbUrl: text("thumb_url"),
    /** sold so far from this stock entry (bills deduct from it) */
    soldWt: wt("sold_wt").notNull().default(0),
    soldPcs: integer("sold_pcs").notNull().default(0),
    status: text("status").notNull().default("stock"), // stock | sold (nothing left)
    billId: integer("bill_id"),
    billNo: integer("bill_no"),
    soldAt: timestamp("sold_at", { withTimezone: true }),
    labelPrintedAt: timestamp("label_printed_at", { withTimezone: true }),
    createdBy: text("created_by"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("items_status_idx").on(t.status),
    index("items_category_idx").on(t.category),
    index("items_type_category_idx").on(t.type, t.category),
    index("items_supplier_idx").on(t.supplier),
  ],
);

/* ───────────── bills (estimate) ───────────── */
export const bills = pgTable(
  "bills",
  {
    id: serial("id").primaryKey(),
    billNo: integer("bill_no").notNull().unique(),
    billDate: date("bill_date").notNull(),
    customerName: text("customer_name").notNull().default(""),
    mobile: text("mobile").notNull().default(""),
    /** mobile if given, else "n:" + lower(name); used for the credit ledger */
    customerKey: text("customer_key").notNull().default(""),
    /** Σ line amounts before discounts */
    itemTotal: money("item_total").notNull(),
    /** Σ line discounts */
    discount: money("discount").notNull().default(0),
    payable: money("payable").notNull(),
    cash: money("cash").notNull().default(0),
    upi: money("upi").notNull().default(0),
    bank: money("bank").notNull().default(0),
    due: money("due").notNull().default(0),
    changeReturned: money("change_returned").notNull().default(0),
    note: text("note").notNull().default(""),
    cancelled: boolean("cancelled").notNull().default(false),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdBy: text("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("bills_date_idx").on(t.billDate), index("bills_customer_idx").on(t.customerKey)],
);

/* one product line: amount = qty × (weight × rate + labour) − discount, all typed at the counter */
export const billLines = pgTable(
  "bill_lines",
  {
    id: serial("id").primaryKey(),
    billId: integer("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    /** set when the line came from a stock item (its tag) */
    itemId: integer("item_id").references(() => items.id, { onDelete: "set null" }),
    tag: text("tag").notNull().default(""),
    /** 925 | gifting | jhewar | mrp | gold */
    type: text("type").notNull(),
    product: text("product").notNull(),
    qty: integer("qty").notNull().default(1),
    /** grams per piece */
    weight: wt("weight").notNull().default(0),
    /** ₹ per gram */
    rate: money("rate").notNull().default(0),
    /** ₹ per piece */
    labour: money("labour").notNull().default(0),
    discount: money("discount").notNull().default(0),
    /** qty × weight × rate + qty × labour, before discount */
    gross: money("gross").notNull(),
    amount: money("amount").notNull(),
    /** purchase cost when known (stock items); owner-only */
    cost: money("cost"),
  },
  (t) => [index("bill_lines_bill_idx").on(t.billId), index("bill_lines_type_idx").on(t.type)],
);

/* stock taken by a bill line: one row per stock entry it came from (put back when the bill is cancelled) */
export const stockMoves = pgTable(
  "stock_moves",
  {
    id: serial("id").primaryKey(),
    itemId: integer("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    billId: integer("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    billLineId: integer("bill_line_id").references(() => billLines.id, { onDelete: "cascade" }),
    wt: wt("wt").notNull().default(0),
    pcs: integer("pcs").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("stock_moves_item_idx").on(t.itemId), index("stock_moves_bill_idx").on(t.billId)],
);

/* the shop's segments (edited in Settings); id is stored on items and bill lines and never changes */
export const segments = pgTable("segments", {
  id: text("id").primaryKey(),
  nameEn: text("name_en").notNull(),
  nameHi: text("name_hi").notNull().default(""),
  /** weight | mrp | either | amount (see src/lib/segments.ts) */
  price: text("price").notNull().default("weight"),
  tagPrefix: text("tag_prefix").notNull().default(""),
  /** false: this segment's tags print without a barcode / QR (Zewar) */
  barcode: boolean("barcode").notNull().default(true),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: createdAt(),
});

/* the shop's own products for each bill type (presets live in src/lib/products.ts) */
export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("products_type_name_idx").on(t.type, sql`lower(${t.name})`)],
);

/* the shop's suppliers: the choices when adding stock and in its Excel (stock keeps the name as text) */
export const suppliers = pgTable(
  "suppliers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("suppliers_name_idx").on(sql`lower(${t.name})`)],
);

/* ───────────── credit payments received (उधार जमा) ───────────── */
export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    customerName: text("customer_name").notNull().default(""),
    mobile: text("mobile").notNull().default(""),
    customerKey: text("customer_key").notNull(),
    amount: money("amount").notNull(),
    mode: text("mode").notNull().default("cash"), // cash | upi | bank
    payDate: date("pay_date").notNull(),
    note: text("note").notNull().default(""),
    createdBy: text("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("payments_customer_idx").on(t.customerKey)],
);

/* ───────────── shop expenses (chai, auto, …): owner only ───────────── */
export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    spentOn: date("spent_on").notNull(),
    /** what for: a preset (Chai, Auto…) or the owner's own word */
    category: text("category").notNull(),
    amount: money("amount").notNull(),
    mode: text("mode").notNull().default("cash"), // cash | upi
    note: text("note").notNull().default(""),
    createdBy: text("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("expenses_day_idx").on(t.spentOn)],
);

/* ───────────── photos: used only when Vercel Blob is not configured ───────────── */
export const photos = pgTable("photos", {
  id: serial("id").primaryKey(),
  mime: text("mime").notNull().default("image/jpeg"),
  data: bytea("data").notNull(),
  createdAt: createdAt(),
});

export type Item = typeof items.$inferSelect;
export type StockMove = typeof stockMoves.$inferSelect;
export type Bill = typeof bills.$inferSelect;
export type BillLine = typeof billLines.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type User = typeof users.$inferSelect;
