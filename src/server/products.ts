import "server-only";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { allSegments } from "@/lib/segments";
import { requireUser } from "./auth";

/** the shop's own products, grouped by bill type */
export async function shopProducts(): Promise<Record<string, string[]>> {
  await requireUser();
  const db = await getDb();
  const rows = await db.select({ type: products.type, name: products.name }).from(products).orderBy(asc(products.id));
  const out: Record<string, string[]> = Object.fromEntries(allSegments().map((b) => [b.id, [] as string[]]));
  for (const r of rows) if (r.type in out) out[r.type].push(r.name);
  return out;
}
