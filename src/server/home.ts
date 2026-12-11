import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { bills, items } from "@/db/schema";
import { requireUser } from "./auth";
import { creditLedger } from "./reports";

/** small counts for the home screen and its "getting started" checklist */
export async function homeCounts() {
  await requireUser();
  const db = await getDb();
  const [[it], [bl], credit] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        inStock: sql<number>`count(*) filter (where ${items.status} = 'stock')::int`,
        labelled: sql<number>`count(*) filter (where ${items.labelPrintedAt} is not null)::int`,
        needLabel: sql<number>`count(*) filter (where ${items.status} = 'stock' and ${items.labelPrintedAt} is null)::int`,
      })
      .from(items),
    db.select({ total: sql<number>`count(*)::int` }).from(bills),
    creditLedger(),
  ]);
  const owing = credit.filter((c) => c.balance > 0);
  return {
    items: Number(it.total),
    inStock: Number(it.inStock),
    labelled: Number(it.labelled),
    needLabel: Number(it.needLabel),
    bills: Number(bl.total),
    creditPeople: owing.length,
    creditTotal: owing.reduce((s, c) => s + c.balance, 0),
  };
}
