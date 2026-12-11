import "server-only";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { BILL_TYPES, type BillType } from "@/lib/billing";
import { requireUser } from "./auth";

/** the shop's own products, grouped by bill type */
export async function shopProducts(): Promise<Record<BillType, string[]>> {
  await requireUser();
  const db = await getDb();
  const rows = await db.select({ type: products.type, name: products.name }).from(products).orderBy(asc(products.id));
  const out = Object.fromEntries(BILL_TYPES.map((b) => [b.id, [] as string[]])) as Record<BillType, string[]>;
  for (const r of rows) if (r.type in out) out[r.type as BillType].push(r.name);
  return out;
}
