"use server";

import { inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { items } from "@/db/schema";
import { errorMessage, type ActionResult } from "@/lib/result";
import { requireUser } from "@/server/auth";
import { getT } from "@/server/i18n";

export async function markLabelsPrinted(ids: number[]): Promise<ActionResult<{ count: number }>> {
  const t = await getT();
  try {
    await requireUser();
    const clean = Array.from(new Set(ids.filter((n) => Number.isInteger(n) && n > 0))).slice(0, 1000);
    if (!clean.length) return { ok: false, error: t("No items selected.", "कोई आइटम नहीं चुना।") };
    const db = await getDb();
    await db.update(items).set({ labelPrintedAt: new Date() }).where(inArray(items.id, clean));
    revalidatePath("/", "layout");
    return { ok: true, data: { count: clean.length } };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
