"use server";

import { desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { rates } from "@/db/schema";
import { isYmd, todayIST } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { makeT } from "@/lib/i18n";

import type { ActionResult } from "@/lib/result";

export async function setRate(input: { rateKg: number; rateDate?: string }): Promise<ActionResult> {
  const user = await requireUser();
  const t = makeT(user.lang);
  const rateKg = Math.round(Number(input.rateKg) * 100) / 100;
  if (!Number.isFinite(rateKg) || rateKg < 1000 || rateKg > 10_000_000) {
    return { ok: false, error: t("Enter the rate in ₹ per kg (e.g. 95000).", "भाव ₹ प्रति किलो में डालें (जैसे 95000)।") };
  }
  const today = todayIST();
  const rateDate = input.rateDate && isYmd(input.rateDate) ? input.rateDate : today;
  if (rateDate > today) return { ok: false, error: t("Cannot set a rate for a future date.", "आगे की तारीख का भाव नहीं डाल सकते।") };
  if (rateDate !== today && !user.isOwner) return { ok: false, error: t("Only the owner can change a past date’s rate.", "पुरानी तारीख का भाव सिर्फ़ मालिक बदल सकते हैं।") };

  const db = await getDb();
  await db
    .insert(rates)
    .values({ rateDate, rateKg, createdBy: user.name })
    .onConflictDoUpdate({ target: rates.rateDate, set: { rateKg, updatedAt: new Date(), createdBy: user.name } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function recentRates(): Promise<{ rateDate: string; rateKg: number }[]> {
  await requireUser();
  const db = await getDb();
  return db
    .select({ rateDate: rates.rateDate, rateKg: rates.rateKg })
    .from(rates)
    .orderBy(desc(rates.rateDate))
    .limit(7);
}
