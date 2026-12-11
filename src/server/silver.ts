import "server-only";
import { desc, eq, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { silverDays } from "@/db/schema";
import { todayIST } from "@/lib/dates";
import { loadSettings } from "./settings";

const FEED = "https://api.gold-api.com/price/XAG/INR";
const GRAMS_PER_TROY_OZ = 31.1034768;
/** how long one upstream reading is reused (the feed itself moves every few seconds) */
const FRESH_MS = 20_000;

export type LiveSilver = {
  ok: true;
  /** estimated Indian market price, ₹/kg of 999 silver, before GST */
  indiaKg: number;
  /** the same with 3% GST */
  indiaKgGst: number;
  /** change since the first reading of the day (₹/kg, India estimate) */
  change: number;
  changePct: number;
  highKg: number;
  lowKg: number;
  /** yesterday's last India estimate, when known */
  prevCloseKg: number | null;
  intlKg: number;
  usdOz: number;
  usdInr: number;
  duty: number;
  /** when the market feed last moved (ISO) */
  sourceAt: string;
  fetchedAt: string;
};
export type LiveSilverResult = LiveSilver | { ok: false; error: string };

type Reading = { intlKg: number; usdOz: number; usdInr: number; sourceAt: Date; fetchedAt: number };
let last: Reading | null = null;
let inflight: Promise<Reading> | null = null;

async function fetchReading(): Promise<Reading> {
  const res = await fetch(FEED, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`feed ${res.status}`);
  const j = (await res.json()) as { price?: number; exchangeRate?: number; updatedAt?: string };
  const inrOz = Number(j.price);
  const usdInr = Number(j.exchangeRate);
  if (!(inrOz > 0) || !(usdInr > 0)) throw new Error("feed returned no price");
  return {
    intlKg: (inrOz / GRAMS_PER_TROY_OZ) * 1000,
    usdOz: inrOz / usdInr,
    usdInr,
    sourceAt: j.updatedAt ? new Date(j.updatedAt) : new Date(),
    fetchedAt: Date.now(),
  };
}

async function reading(): Promise<Reading> {
  if (last && Date.now() - last.fetchedAt < FRESH_MS) return last;
  inflight ??= fetchReading()
    .then(async (r) => {
      last = r;
      await record(r).catch(() => {});
      return r;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** keep today's open / high / low / last in the database */
async function record(r: Reading) {
  const db = await getDb();
  const day = todayIST();
  const kg = Math.round(r.intlKg * 100) / 100;
  await db
    .insert(silverDays)
    .values({ day, openKg: kg, highKg: kg, lowKg: kg, lastKg: kg, usdOz: r.usdOz, usdInr: r.usdInr, sourceAt: r.sourceAt })
    .onConflictDoUpdate({
      target: silverDays.day,
      set: {
        highKg: sql`greatest(${silverDays.highKg}, ${kg})`,
        lowKg: sql`least(${silverDays.lowKg}, ${kg})`,
        lastKg: kg,
        usdOz: r.usdOz,
        usdInr: r.usdInr,
        sourceAt: r.sourceAt,
        updatedAt: new Date(),
      },
    });
}

export async function liveSilver(): Promise<LiveSilverResult> {
  try {
    const [r, s] = await Promise.all([reading(), loadSettings()]);
    const db = await getDb();
    const day = todayIST();
    const [[today], [prev]] = await Promise.all([
      db.select().from(silverDays).where(eq(silverDays.day, day)),
      db.select().from(silverDays).where(lt(silverDays.day, day)).orderBy(desc(silverDays.day)).limit(1),
    ]);
    const k = 1 + (Number(s.importDuty) || 0) / 100;
    const indiaKg = r.intlKg * k;
    const open = today ? today.openKg * k : indiaKg;
    return {
      ok: true,
      indiaKg: Math.round(indiaKg),
      indiaKgGst: Math.round(indiaKg * 1.03),
      change: Math.round(indiaKg - open),
      changePct: open ? ((indiaKg - open) / open) * 100 : 0,
      highKg: Math.round(Math.max(today ? today.highKg * k : indiaKg, indiaKg)),
      lowKg: Math.round(Math.min(today ? today.lowKg * k : indiaKg, indiaKg)),
      prevCloseKg: prev ? Math.round(prev.lastKg * k) : null,
      intlKg: Math.round(r.intlKg),
      usdOz: Math.round(r.usdOz * 100) / 100,
      usdInr: Math.round(r.usdInr * 100) / 100,
      duty: Number(s.importDuty) || 0,
      sourceAt: r.sourceAt.toISOString(),
      fetchedAt: new Date(r.fetchedAt).toISOString(),
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unavailable" };
  }
}
