"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { billLines, items, products, segments, settings } from "@/db/schema";
import { errorMessage, type ActionResult } from "@/lib/result";
import { PRICE_MODES, purityFrom, purityLabelFrom, segmentIdFrom, type PriceMode } from "@/lib/segments";
import { requireOwner } from "@/server/auth";
import { getT } from "@/server/i18n";

const input = z.object({
  id: z.string().trim().max(40).optional(),
  en: z.string().trim().min(1).max(40),
  hi: z.string().trim().max(40).default(""),
  price: z.enum(PRICE_MODES as [PriceMode, ...PriceMode[]]),
  tag: z.string().trim().max(6).default(""),
  barcode: z.boolean().default(true),
  active: z.boolean().default(true),
});

/** owner: add a segment, or change one (name, how it is sold, tag letters, barcode on tags, shown / hidden) */
export async function saveSegment(raw: z.input<typeof input>): Promise<ActionResult<{ id: string }>> {
  const t = await getT();
  try {
    await requireOwner();
    const parsed = input.safeParse(raw);
    if (!parsed.success) return { ok: false, error: t("Type the segment name.", "सेगमेंट का नाम लिखें।") };
    const v = parsed.data;
    const tag = v.tag.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!tag) return { ok: false, error: t("Type the tag letters (like S or MT).", "टैग के अक्षर लिखें (जैसे S या MT)।") };
    if (tag.length > 4) return { ok: false, error: t("Tag letters: at most 4.", "टैग के अक्षर: ज़्यादा से ज़्यादा 4।") };
    const tagPrefix = `${tag}-`;

    const db = await getDb();
    const id = await db.transaction(async (tx) => {
      const all = await tx.select().from(segments).for("update");
      const others = all.filter((s) => s.id !== v.id);
      if (others.some((s) => s.nameEn.trim().toLowerCase() === v.en.toLowerCase())) {
        throw new Error(t(`There is already a segment called ${v.en}.`, `${v.en} नाम का सेगमेंट पहले से है।`));
      }
      const clash = others.find((s) => s.tagPrefix.toUpperCase() === tagPrefix);
      if (clash) throw new Error(t(`${clash.nameEn} already uses the tag letters ${tagPrefix}`, `${clash.nameEn} पहले से ${tagPrefix} अक्षर लेता है`));

      if (v.id) {
        const cur = all.find((s) => s.id === v.id);
        if (!cur) throw new Error(t("Segment not found.", "सेगमेंट नहीं मिला।"));
        if (cur.price !== v.price) {
          // stock already priced one way would be billed wrongly the other way
          const [{ n }] = await tx
            .select({ n: sql<number>`count(*)::int` })
            .from(items)
            .where(and(eq(items.type, cur.id), eq(items.status, "stock")));
          if (n > 0) {
            throw new Error(
              t(
                `${cur.nameEn} has ${n} item(s) in stock, so how it is sold cannot change. Make a new segment instead.`,
                `${cur.nameEn} के ${n} आइटम स्टॉक में हैं, इसलिए बिकने का तरीका नहीं बदल सकता। नया सेगमेंट बनाएँ।`,
              ),
            );
          }
        }
        if (!v.active && others.filter((s) => s.active && s.price !== "amount").length === 0) {
          throw new Error(t("Keep at least one segment for stock.", "स्टॉक के लिए कम से कम एक सेगमेंट रखें।"));
        }
        await tx
          .update(segments)
          .set({ nameEn: v.en, nameHi: v.hi, price: v.price, tagPrefix, barcode: v.barcode, active: v.active })
          .where(eq(segments.id, cur.id));
        return cur.id;
      }

      const newId = segmentIdFrom(v.en, all.map((s) => s.id));
      const sort = Math.max(0, ...all.map((s) => s.sort)) + 1;
      await tx.insert(segments).values({ id: newId, nameEn: v.en, nameHi: v.hi, price: v.price, tagPrefix, barcode: v.barcode, active: true, sort });
      return newId;
    });

    revalidatePath("/", "layout");
    return { ok: true, data: { id } };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

/** owner: remove a segment that was never used (one with stock or bills can only be hidden) */
export async function deleteSegment(id: string): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    await db.transaction(async (tx) => {
      const [cur] = await tx.select().from(segments).where(eq(segments.id, id)).for("update");
      if (!cur) throw new Error(t("Segment not found.", "सेगमेंट नहीं मिला।"));
      const [[a], [b]] = await Promise.all([
        tx.select({ n: sql<number>`count(*)::int` }).from(items).where(eq(items.type, id)),
        tx.select({ n: sql<number>`count(*)::int` }).from(billLines).where(eq(billLines.type, id)),
      ]);
      if (a.n > 0 || b.n > 0) {
        throw new Error(
          t(
            `${cur.nameEn} is used on stock or bills, so it cannot be deleted. Hide it instead.`,
            `${cur.nameEn} स्टॉक या बिल में है, इसलिए हट नहीं सकता। इसे छिपा दें।`,
          ),
        );
      }
      const [{ left }] = await tx
        .select({ left: sql<number>`count(*) filter (where ${segments.active} and ${segments.price} <> 'amount')::int` })
        .from(segments)
        .where(sql`${segments.id} <> ${id}`);
      if (left === 0) throw new Error(t("Keep at least one segment for stock.", "स्टॉक के लिए कम से कम एक सेगमेंट रखें।"));
      await tx.delete(products).where(eq(products.type, id));
      await tx.delete(segments).where(eq(segments.id, id));
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

async function purityList() {
  const db = await getDb();
  const [cfg] = await db.select({ p: settings.purityOptions }).from(settings).where(eq(settings.id, 1));
  return { db, list: cfg?.p ?? [] };
}

/** owner: add a purity choice: "92.5", "999", "80" or a range like "60-70" */
export async function addPurity(text: string): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const value = purityFrom(String(text ?? ""));
    if (value == null) return { ok: false, error: t("Type a purity like 92.5, 999 or 60-70.", "टंच ऐसे लिखें: 92.5, 999 या 60-70।") };
    const label = purityLabelFrom(String(text));
    const { db, list } = await purityList();
    if (list.some((o) => o.value === value)) return { ok: false, error: t(`${label} is already in the list.`, `${label} पहले से सूची में है।`) };
    const next = [...list, { value, label }].sort((a, b) => a.value - b.value);
    await db.update(settings).set({ purityOptions: next }).where(eq(settings.id, 1));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

/** owner: remove a purity choice (stock that has it keeps its purity) */
export async function removePurity(value: number): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const { db, list } = await purityList();
    const next = list.filter((o) => o.value !== value);
    if (next.length === 0) return { ok: false, error: t("Keep at least one purity.", "कम से कम एक टंच रखें।") };
    await db.update(settings).set({ purityOptions: next }).where(eq(settings.id, 1));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
