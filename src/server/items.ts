import "server-only";
import { and, asc, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { items, type Item } from "@/db/schema";
import type { PricingBasis } from "@/lib/calc";
import { categoriesMatching } from "@/lib/categories";
import { requireUser, type CurrentUser } from "./auth";

/** purchase price and supplier cost are owner-only: strip them for staff */
export function forViewer<T extends Partial<Item>>(item: T, user: CurrentUser): T {
  if (user.isOwner) return item;
  return {
    ...item,
    purchaseRateKg: null,
    purchaseLabourG: null,
    purchasePrice: null,
    purchaseBillNo: "",
  };
}

export type ItemFilter = {
  q?: string;
  status?: "stock" | "sold" | "all";
  category?: string;
  /** bill type */
  type?: string;
  /** added to stock between these days (YYYY-MM-DD, India time), both included */
  from?: string;
  to?: string;
  sort?: StockSort;
  limit?: number;
};

export type StockSort = "new" | "old" | "heavy" | "tag";

const ORDER: Record<StockSort, SQL[]> = {
  new: [sql`${items.id} desc`],
  old: [sql`${items.id} asc`],
  heavy: [sql`greatest(${items.netWt} - ${items.soldWt}, 0) desc`, sql`${items.id} desc`],
  tag: [sql`${items.tag} asc`],
};

/** the day an entry was added, in India time */
const addedDay = sql`(${items.createdAt} at time zone 'Asia/Kolkata')::date`;

function whereFor(f: ItemFilter): SQL | undefined {
  const conds: SQL[] = [];
  if (f.status && f.status !== "all") conds.push(eq(items.status, f.status));
  if (f.category) conds.push(sql`lower(${items.category}) = lower(${f.category})`);
  if (f.type) conds.push(eq(items.type, f.type));
  if (f.from) conds.push(sql`${addedDay} >= ${f.from}::date`);
  if (f.to) conds.push(sql`${addedDay} <= ${f.to}::date`);
  const q = f.q?.trim();
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    // a category typed in Hindi (पायल) also finds items stored in English (Payal)
    const cats = categoriesMatching(q);
    conds.push(
      or(
        ilike(items.tag, like),
        ilike(items.name, like),
        ilike(items.supplier, like),
        ilike(items.category, like),
        ...(cats.length ? [inArray(items.category, cats)] : []),
      )!,
    );
  }
  return conds.length ? and(...conds) : undefined;
}

export type ListItem = Pick<
  Item,
  | "id"
  | "tag"
  | "type"
  | "category"
  | "name"
  | "pcs"
  | "netWt"
  | "fineWt"
  | "purity"
  | "labourType"
  | "labour"
  | "stoneCharge"
  | "fixedSalePrice"
  | "thumbUrl"
  | "status"
  | "soldWt"
  | "soldPcs"
  | "billNo"
  | "supplier"
  | "createdAt"
>;

export async function listItems(f: ItemFilter) {
  await requireUser();
  const db = await getDb();
  const limit = Math.min(Math.max(f.limit ?? 60, 1), 2000);
  const rows = await db
    .select({
      id: items.id,
      tag: items.tag,
      type: items.type,
      category: items.category,
      name: items.name,
      pcs: items.pcs,
      netWt: items.netWt,
      fineWt: items.fineWt,
      purity: items.purity,
      labourType: items.labourType,
      labour: items.labour,
      stoneCharge: items.stoneCharge,
      fixedSalePrice: items.fixedSalePrice,
      thumbUrl: items.thumbUrl,
      status: items.status,
      soldWt: items.soldWt,
      soldPcs: items.soldPcs,
      billNo: items.billNo,
      supplier: items.supplier,
      createdAt: items.createdAt,
    })
    .from(items)
    .where(whereFor(f))
    .orderBy(...ORDER[f.sort ?? "new"])
    .limit(limit + 1);
  return { rows: rows.slice(0, limit), hasMore: rows.length > limit };
}

/** totals for the filtered list; value uses the same rounding as salePrice() */
export async function itemTotals(f: ItemFilter, rateKg: number, basis: PricingBasis) {
  const user = await requireUser();
  const db = await getDb();
  // share of each entry still in stock (1 when nothing sold yet)
  const left = sql`(case when ${items.netWt} > 0 then greatest(${items.netWt} - ${items.soldWt}, 0) / ${items.netWt}
    when ${items.pcs} > 0 then greatest(${items.pcs} - ${items.soldPcs}, 0)::numeric / ${items.pcs} else 0 end)`;
  const w = basis === "net" ? sql`${items.netWt} * ${left}` : sql`${items.fineWt} * ${left}`;
  const [t] = await db
    .select({
      count: sql<number>`count(*)::int`,
      pcs: sql<number>`coalesce(sum(greatest(${items.pcs} - ${items.soldPcs}, 0)),0)::int`,
      net: sql<number>`coalesce(sum(greatest(${items.netWt} - ${items.soldWt}, 0)),0)::float8`,
      fine: sql<number>`coalesce(sum(${items.fineWt} * ${left}),0)::float8`,
      value: sql<number>`coalesce(sum(case when coalesce(${items.fixedSalePrice},0) > 0 then round(${items.fixedSalePrice} * ${left})
        else round(${w} * ${rateKg}::numeric / 1000)
           + round((case when ${items.labourType} = 'fixed' then ${items.labour} else ${items.netWt} * ${items.labour} end) * ${left})
           + round(${items.stoneCharge} * ${left}) end),0)::float8`,
      cost: sql<number>`coalesce(sum(${items.purchasePrice} * ${left}),0)::float8`,
      missingCost: sql<number>`count(*) filter (where ${items.purchasePrice} is null)::int`,
    })
    .from(items)
    .where(whereFor(f));
  return user.isOwner ? t : { ...t, cost: 0, missingCost: 0 };
}

export async function getItem(id: number) {
  const user = await requireUser();
  const db = await getDb();
  const [row] = await db.select().from(items).where(eq(items.id, id));
  return row ? forViewer(row, user) : null;
}

export async function getItemByTag(tag: string) {
  const user = await requireUser();
  const db = await getDb();
  const [row] = await db
    .select()
    .from(items)
    .where(sql`upper(${items.tag}) = upper(${tag.trim()})`);
  return row ? forViewer(row, user) : null;
}

export async function supplierNames(): Promise<string[]> {
  await requireUser();
  const db = await getDb();
  const rows = await db
    .selectDistinct({ s: items.supplier })
    .from(items)
    .where(ne(items.supplier, ""))
    .orderBy(asc(items.supplier))
    .limit(300);
  return rows.map((r) => r.s);
}

export async function recentCategories(): Promise<string[]> {
  await requireUser();
  const db = await getDb();
  const rows = await db
    .select({ c: items.category, last: sql<number>`max(${items.id})` })
    .from(items)
    .groupBy(items.category)
    .orderBy(desc(sql`max(${items.id})`))
    .limit(8);
  return rows.map((r) => r.c);
}

export function formatTag(prefix: string, n: number): string {
  return `${prefix}${String(n).padStart(4, "0")}`;
}

export async function categoryCounts() {
  await requireUser();
  const db = await getDb();
  return db
    .select({ category: items.category, count: sql<number>`count(*)::int` })
    .from(items)
    .where(eq(items.status, "stock"))
    .groupBy(items.category)
    .orderBy(desc(sql`count(*)`));
}

/** columns a printed label can use; purchase rate and labour only for the owner */
export function labelColumns(isOwner: boolean) {
  return {
    id: items.id,
    tag: items.tag,
    type: items.type,
    category: items.category,
    name: items.name,
    grossWt: items.grossWt,
    netWt: items.netWt,
    purity: items.purity,
    pcs: items.pcs,
    labourType: items.labourType,
    labour: items.labour,
    fixedSalePrice: items.fixedSalePrice,
    supplier: items.supplier,
    purchaseRateKg: isOwner ? items.purchaseRateKg : sql<number | null>`null`.mapWith(Number),
    purchaseLabourG: isOwner ? items.purchaseLabourG : sql<number | null>`null`.mapWith(Number),
    purchasePrice: isOwner ? items.purchasePrice : sql<number | null>`null`.mapWith(Number),
  };
}

/** owner: how many stock entries still have no purchase cost or supplier (0 for staff) */
export async function countWithoutCost(): Promise<number> {
  const user = await requireUser();
  if (!user.isOwner) return 0;
  const db = await getDb();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(items)
    .where(and(eq(items.status, "stock"), or(sql`${items.purchasePrice} is null`, eq(items.supplier, ""))));
  return n;
}
