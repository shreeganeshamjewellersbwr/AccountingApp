"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { isBillType } from "@/lib/billing";
import { presetsOf } from "@/lib/products";
import { errorMessage, type ActionResult } from "@/lib/result";
import { requireOwner, requireUser } from "@/server/auth";
import { getT } from "@/server/i18n";

const input = z.object({ type: z.string().refine(isBillType, "Choose a segment"), name: z.string().trim().min(1).max(60) });

/** add a product to a type's list (anyone at the counter); returns the stored name */
export async function addProduct(raw: z.input<typeof input>): Promise<ActionResult<{ name: string }>> {
  const t = await getT();
  try {
    await requireUser();
    const parsed = input.safeParse(raw);
    if (!parsed.success) return { ok: false, error: t("Type a product name.", "प्रोडक्ट का नाम लिखें।") };
    const { type, name } = parsed.data;
    const preset = presetsOf(type).find((p) => p.en.toLowerCase() === name.toLowerCase() || p.hi === name);
    if (preset) return { ok: true, data: { name: preset.en } };
    const db = await getDb();
    const [existing] = await db
      .select({ name: products.name })
      .from(products)
      .where(and(eq(products.type, type), sql`lower(${products.name}) = lower(${name})`));
    if (existing) return { ok: true, data: { name: existing.name } };
    await db.insert(products).values({ type, name });
    revalidatePath("/", "layout");
    return { ok: true, data: { name } };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

/** remove one of the shop's own products (owner); old bills keep the name */
export async function removeProduct(raw: z.input<typeof input>): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const { type, name } = input.parse(raw);
    const db = await getDb();
    await db.delete(products).where(and(eq(products.type, type), eq(products.name, name)));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
