"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { suppliers } from "@/db/schema";
import { errorMessage, type ActionResult } from "@/lib/result";
import { cleanSupplier } from "@/lib/suppliers";
import { requireOwner, requireUser } from "@/server/auth";
import { getT } from "@/server/i18n";
import { supplierSaver } from "@/server/suppliers";

/** add a supplier to the list (owner and staff); returns the stored name */
export async function addSupplier(raw: string): Promise<ActionResult<{ name: string; added: boolean }>> {
  const t = await getT();
  try {
    await requireUser();
    const name = typeof raw === "string" ? cleanSupplier(raw) : "";
    if (!name) return { ok: false, error: t("Type the supplier's name.", "सप्लायर का नाम लिखें।") };
    if (name.length > 80) return { ok: false, error: t("The name can be 80 letters at most.", "नाम 80 अक्षर तक।") };
    const db = await getDb();
    const data = await db.transaction(async (tx) => {
      const before = await tx.$count(suppliers);
      const stored = await supplierSaver(tx)(name);
      return { name: stored, added: (await tx.$count(suppliers)) > before };
    });
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

/** take a supplier off the list (owner); stock already added keeps the name */
export async function removeSupplier(name: string): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    await db.delete(suppliers).where(eq(suppliers.name, String(name)));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
