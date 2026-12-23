import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { expenses } from "@/db/schema";
import { EXPENSE_PRESETS } from "@/lib/expenses";
import { requireOwner } from "./auth";

/** one day's expenses, first entered first */
export async function dayExpenses(day: string) {
  await requireOwner();
  const db = await getDb();
  return db.select().from(expenses).where(eq(expenses.spentOn, day)).orderBy(asc(expenses.id));
}

/** a month (YYYY-MM): total, by kind, and by day */
export async function monthExpenses(month: string) {
  await requireOwner();
  const db = await getDb();
  const inMonth = sql`to_char(${expenses.spentOn}, 'YYYY-MM') = ${month}`;
  const [byCategory, byDay] = await Promise.all([
    db
      .select({
        category: sql<string>`min(${expenses.category})`,
        total: sql<number>`sum(${expenses.amount})::float8`,
        count: sql<number>`count(*)::int`,
      })
      .from(expenses)
      .where(inMonth)
      .groupBy(sql`lower(${expenses.category})`)
      .orderBy(desc(sql`sum(${expenses.amount})`)),
    db
      .select({ day: expenses.spentOn, total: sql<number>`sum(${expenses.amount})::float8`, count: sql<number>`count(*)::int` })
      .from(expenses)
      .where(inMonth)
      .groupBy(expenses.spentOn)
      .orderBy(desc(expenses.spentOn)),
  ]);
  return { byCategory, byDay, total: byCategory.reduce((s, r) => s + r.total, 0) };
}

/** the owner's own words used before (not the presets), most used first */
export async function ownExpenseKinds(): Promise<string[]> {
  await requireOwner();
  const db = await getDb();
  const presets = EXPENSE_PRESETS.map((p) => p.id.toLowerCase());
  const rows = await db
    .select({ category: sql<string>`min(${expenses.category})` })
    .from(expenses)
    .groupBy(sql`lower(${expenses.category})`)
    .orderBy(desc(sql`count(*)`))
    .limit(20);
  return rows.map((r) => r.category).filter((c) => !presets.includes(c.toLowerCase())).slice(0, 6);
}
