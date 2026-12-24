import "server-only";
import { and, asc, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { billLines, bills, items, stockMoves } from "@/db/schema";
import { ofSupplier } from "./items";
import { requireUser } from "./auth";

export type BillFilter = { q?: string; from?: string; to?: string; /** bills with an item of this supplier */ supplier?: string; limit?: number };

export async function listBills(f: BillFilter) {
  await requireUser();
  const db = await getDb();
  const conds: SQL[] = [];
  if (f.from) conds.push(gte(bills.billDate, f.from));
  if (f.to) conds.push(lte(bills.billDate, f.to));
  if (f.supplier) {
    // stock taken by the bill, and the scanned item (a cancelled bill has given its stock back)
    conds.push(sql`(exists (select 1 from ${stockMoves} join ${items} on ${items.id} = ${stockMoves.itemId} where ${stockMoves.billId} = ${bills.id} and ${ofSupplier(f.supplier)})
      or exists (select 1 from ${billLines} join ${items} on ${items.id} = ${billLines.itemId} where ${billLines.billId} = ${bills.id} and ${ofSupplier(f.supplier)}))`);
  }
  const q = f.q?.trim();
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    const n = Number(q.replace(/^#/, ""));
    conds.push(
      or(
        ilike(bills.customerName, like),
        ilike(bills.mobile, like),
        Number.isInteger(n) && n > 0 ? eq(bills.billNo, n) : undefined,
      )!,
    );
  }
  const limit = Math.min(f.limit ?? 50, 1000);
  const rows = await db
    .select({
      id: bills.id,
      billNo: bills.billNo,
      billDate: bills.billDate,
      createdAt: bills.createdAt,
      customerName: bills.customerName,
      mobile: bills.mobile,
      payable: bills.payable,
      due: bills.due,
      cancelled: bills.cancelled,
      // names written out: in a one-table select Drizzle drops the table name, and "id" would be the line's own
      lineCount: sql<number>`(select count(*)::int from bill_lines l where l.bill_id = "bills"."id")`,
    })
    .from(bills)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(bills.billNo))
    .limit(limit + 1);
  return { rows: rows.slice(0, limit), hasMore: rows.length > limit };
}

export async function getBill(id: number) {
  const user = await requireUser();
  const db = await getDb();
  const [bill] = await db.select().from(bills).where(eq(bills.id, id));
  if (!bill) return null;
  const lines = await db.select().from(billLines).where(eq(billLines.billId, id)).orderBy(asc(billLines.id));
  return { bill, lines: user.isOwner ? lines : lines.map((l) => ({ ...l, cost: null })) };
}
