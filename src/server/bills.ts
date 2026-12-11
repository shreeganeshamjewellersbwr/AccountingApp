import "server-only";
import { and, asc, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { billLines, bills } from "@/db/schema";
import { requireUser } from "./auth";

export type BillFilter = { q?: string; from?: string; to?: string; limit?: number };

export async function listBills(f: BillFilter) {
  await requireUser();
  const db = await getDb();
  const conds: SQL[] = [];
  if (f.from) conds.push(gte(bills.billDate, f.from));
  if (f.to) conds.push(lte(bills.billDate, f.to));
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
      lineCount: sql<number>`(select count(*)::int from ${billLines} where ${billLines.billId} = ${bills.id})`,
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
