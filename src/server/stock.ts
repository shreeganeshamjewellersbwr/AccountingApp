import { labourPerGram } from "@/lib/billing";
import "server-only";
import { asc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { items } from "@/db/schema";
import { stockKey, type StockLevel } from "@/lib/stock";
import { whereFor, type ItemFilter } from "./items";
import { requireUser } from "./auth";

const leftWtSql = sql<number>`coalesce(sum(greatest(${items.netWt} - ${items.soldWt}, 0)) filter (where ${items.status} = 'stock'), 0)::float8`;
const leftPcsSql = sql<number>`coalesce(sum(greatest(${items.pcs} - ${items.soldPcs}, 0)) filter (where ${items.status} = 'stock'), 0)::int`;

export type StockRow = {
  type: string;
  item: string;
  /** stock entries (tags) with something left */
  entries: number;
  leftWt: number;
  leftPcs: number;
  soldWt: number;
  soldPcs: number;
  /** all entries have a weight (else counted by pieces) */
  weighed: boolean;
  /** labour of the oldest entry still in stock (what the bill fills in) */
  labour: number | null;
  labourType: string | null;
  pcsOfThat: number | null;
};

/** what is left of every item of every type (only items that were ever stocked), or of the filtered entries, sold ones too */
export async function stockSummary(f?: ItemFilter): Promise<StockRow[]> {
  await requireUser();
  const db = await getDb();
  const rows = await db
    .select({
      type: items.type,
      item: sql<string>`min(${items.category})`,
      entries: sql<number>`count(*) filter (where ${items.status} = 'stock')::int`,
      leftWt: leftWtSql,
      leftPcs: leftPcsSql,
      soldWt: sql<number>`coalesce(sum(${items.soldWt}), 0)::float8`,
      soldPcs: sql<number>`coalesce(sum(${items.soldPcs}), 0)::int`,
      weighed: sql<boolean>`bool_and(${items.netWt} > 0)`,
      labour: sql<number | null>`((array_agg(${items.labour} order by ${items.id}) filter (where ${items.status} = 'stock'))[1])::float8`,
      labourType: sql<string | null>`(array_agg(${items.labourType} order by ${items.id}) filter (where ${items.status} = 'stock'))[1]`,
      pcsOfThat: sql<number | null>`(array_agg(${items.pcs} order by ${items.id}) filter (where ${items.status} = 'stock'))[1]`,
    })
    .from(items)
    .where(f && whereFor({ q: f.q, supplier: f.supplier, from: f.from, to: f.to }))
    .groupBy(items.type, sql`lower(${items.category})`)
    .orderBy(asc(items.type), sql`lower(${items.category})`);
  return rows;
}

/** stock left per type + item, keyed by stockKey(), for the bill screen's "stock is less" warning */
export async function stockLevels(): Promise<Record<string, StockLevel>> {
  const rows = await stockSummary();
  return Object.fromEntries(
    rows.map((r) => [stockKey(r.type, r.item), { wt: r.leftWt, pcs: r.leftPcs, weighed: r.weighed, labour: labourFor(r) }]),
  );
}

/** the labour a bill line of this item starts with: making per gram on weight segments, per piece otherwise (null when it can't be known yet) */
function labourFor(r: StockRow): number | null {
  if (r.labour == null || r.labour <= 0) return null;
  if (labourPerGram(r.type) && r.weighed) return r.labourType === "fixed" ? null : r.labour;
  return r.labourType === "fixed" ? Math.round(r.labour / Math.max(1, r.pcsOfThat ?? 1)) : null;
}
