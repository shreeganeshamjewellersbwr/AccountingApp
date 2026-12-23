"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { expenses } from "@/db/schema";
import { isYmd, todayIST } from "@/lib/dates";
import { errorMessage, type ActionResult } from "@/lib/result";
import { requireOwner } from "@/server/auth";
import { getT } from "@/server/i18n";
import type { T } from "@/lib/i18n";

const input = (t: T) =>
  z.object({
    spentOn: z.string(),
    category: z.string().trim().min(1, t("Choose what it was for", "किसलिए खर्च हुआ, चुनें")).max(60),
    amount: z.number().positive(t("Enter the amount", "रकम डालें")).max(10_000_000),
    mode: z.enum(["cash", "upi"]).default("cash"),
    note: z.string().trim().max(200).default(""),
  });

/** owner: one expense of the shop (chai, auto, …) */
export async function addExpense(raw: z.input<ReturnType<typeof input>>): Promise<ActionResult> {
  const t = await getT();
  try {
    const user = await requireOwner();
    const parsed = input(t).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? t("Please check the details", "जानकारी जाँचें") };
    const v = parsed.data;
    const today = todayIST();
    const spentOn = isYmd(v.spentOn) && v.spentOn <= today ? v.spentOn : today;
    const db = await getDb();
    await db.insert(expenses).values({ ...v, spentOn, createdBy: user.name });
    revalidatePath("/expenses");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function deleteExpense(id: number): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    await db.delete(expenses).where(eq(expenses.id, id));
    revalidatePath("/expenses");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
