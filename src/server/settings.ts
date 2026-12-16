import "server-only";
import { desc, eq, lte } from "drizzle-orm";
import { getDb, type DB, type Tx } from "@/db";
import { rates, settings, type Settings } from "@/db/schema";
import { todayIST } from "@/lib/dates";
import type { PricingBasis } from "@/lib/calc";

export async function loadSettings(db?: DB | Tx): Promise<Settings> {
  const conn = db ?? (await getDb());
  const [row] = await conn.select().from(settings).where(eq(settings.id, 1));
  if (row) return row;
  await conn.insert(settings).values({ id: 1 }).onConflictDoNothing();
  const [created] = await conn.select().from(settings).where(eq(settings.id, 1));
  return created;
}

/**
 * Silver is always priced on net weight: (bhav + making) × net weight (Dec 2026 lists).
 * Purity is a label only. The old "fine weight" setting is no longer offered.
 */
export function basisOf(): PricingBasis {
  return "net";
}

export type RateInfo = {
  /** ₹ per kg of 999 silver, 0 when no rate was ever entered */
  rateKg: number;
  rateDate: string | null;
  /** true when today's rate has not been entered and an older one is shown */
  stale: boolean;
  today: string;
};

export async function loadRate(db?: DB | Tx): Promise<RateInfo> {
  const conn = db ?? (await getDb());
  const today = todayIST();
  const [row] = await conn
    .select()
    .from(rates)
    .where(lte(rates.rateDate, today))
    .orderBy(desc(rates.rateDate))
    .limit(1);
  if (!row) return { rateKg: 0, rateDate: null, stale: true, today };
  return { rateKg: row.rateKg, rateDate: row.rateDate, stale: row.rateDate !== today, today };
}
