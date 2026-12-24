import "server-only";
import { asc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { suppliers } from "@/db/schema";
import { cleanSupplier } from "@/lib/suppliers";
import { requireUser } from "./auth";

type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0];

/** the shop's supplier list (Add stock → Suppliers), for the form and the Excel dropdown */
export async function supplierList(): Promise<string[]> {
  await requireUser();
  const db = await getDb();
  const rows = await db.select({ name: suppliers.name }).from(suppliers).orderBy(asc(sql`lower(${suppliers.name})`));
  return rows.map((r) => r.name);
}

/** gives a typed supplier the list's spelling ("ajmer" → "Ajmer"); a new name joins the list */
export function supplierSaver(tx: Tx) {
  const known = new Map<string, string>();
  return async (typed: string): Promise<string> => {
    const name = cleanSupplier(typed);
    if (!name) return "";
    const k = name.toLowerCase();
    if (!known.has(k)) {
      const find = () => tx.select({ name: suppliers.name }).from(suppliers).where(sql`lower(${suppliers.name}) = lower(${name})`);
      let [row] = await find();
      if (!row) {
        await tx.insert(suppliers).values({ name }).onConflictDoNothing();
        [row] = await find();
      }
      known.set(k, row?.name ?? name);
    }
    return known.get(k)!;
  };
}
