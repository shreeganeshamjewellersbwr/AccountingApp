"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { items, settings } from "@/db/schema";
import { purchasePrice, weights } from "@/lib/calc";
import { isYmd } from "@/lib/dates";
import { presetCategory } from "@/lib/categories";
import { makeT, type T } from "@/lib/i18n";
import { errorMessage, type ActionResult } from "@/lib/result";
import { requireOwner, requireUser } from "@/server/auth";
import { formatTag } from "@/server/items";
import { getT } from "@/server/i18n";
import { storePhoto } from "@/server/photos";
import { basisOf, loadSettings } from "@/server/settings";

const optMoney = z.number().min(0).max(100_000_000).nullable().optional();

const itemInput = (t: T) =>
  z.object({
  id: z.number().int().positive().optional(),
  tag: z.string().trim().max(40).default(""),
  tagAuto: z.boolean().default(true),
  category: z.string().trim().min(1, t("Choose what the item is", "आइटम क्या है — चुनें")).max(60),
  name: z.string().trim().max(120).default(""),
  pcs: z.number().int().min(1).max(9999).default(1),
  size: z.string().trim().max(40).default(""),
  grossWt: z
    .number({ message: t("Enter the gross weight", "ग्रॉस वज़न डालें") })
    .positive(t("Enter the gross weight", "ग्रॉस वज़न डालें"))
    .max(1_000_000),
  lessWt: z.number().min(0).max(1_000_000).default(0),
  purity: z
    .number()
    .gt(0, t("Enter the purity (tunch)", "टंच डालें"))
    .max(100, t("Purity cannot be over 100%", "टंच 100% से ज़्यादा नहीं")),
  labourType: z.enum(["per_gram", "fixed"]).default("per_gram"),
  labour: z.number().min(0).max(100_000_000).default(0),
  stoneCharge: z.number().min(0).max(100_000_000).default(0),
  supplier: z.string().trim().max(120).default(""),
  purchaseDate: z.string().nullable().optional(),
  purchaseBillNo: z.string().trim().max(60).default(""),
  purchaseRateKg: optMoney,
  purchaseLabourG: optMoney,
  purchasePrice: optMoney,
  purchasePriceManual: z.boolean().default(false),
  fixedSalePrice: optMoney,
  note: z.string().trim().max(500).default(""),
  photoUrl: z.string().max(500).nullable().optional(),
  thumbUrl: z.string().max(500).nullable().optional(),
});

export type ItemInputType = z.input<ReturnType<typeof itemInput>>;

export async function saveItem(raw: ItemInputType): Promise<ActionResult<{ id: number; tag: string }>> {
  let t = makeT("en");
  try {
    const user = await requireUser();
    t = makeT(user.lang);
    const parsed = itemInput(t).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? t("Please check the details", "जानकारी जाँचें") };
    const v = parsed.data;

    const { net, fine } = weights(v.grossWt, v.lessWt, v.purity);
    if (net <= 0) return { ok: false, error: t("Net weight must be more than 0 (gross − less).", "नेट वज़न 0 से ज़्यादा होना चाहिए (ग्रॉस − कम)।") };

    const db = await getDb();
    const s = await loadSettings(db);
    const basis = basisOf(s);

    // purchase block is owner-only
    const purchase = user.isOwner
      ? (() => {
          const rate = v.purchaseRateKg ?? null;
          const lab = v.purchaseLabourG ?? null;
          let price = v.purchasePrice ?? null;
          if (!v.purchasePriceManual) {
            price =
              rate != null && rate > 0
                ? purchasePrice({ netWt: net, fineWt: fine, purchaseRateKg: rate, purchaseLabourG: lab ?? 0 }, basis)
                : null;
          }
          return {
            supplier: v.supplier,
            purchaseDate: v.purchaseDate && isYmd(v.purchaseDate) ? v.purchaseDate : null,
            purchaseBillNo: v.purchaseBillNo,
            purchaseRateKg: rate,
            purchaseLabourG: lab,
            purchasePrice: price,
            purchasePriceManual: v.purchasePriceManual && price != null,
          };
        })()
      : { supplier: v.supplier, purchaseDate: v.purchaseDate && isYmd(v.purchaseDate) ? v.purchaseDate : null };

    const values = {
      category: presetCategory(v.category) ?? v.category,
      name: v.name,
      pcs: v.pcs,
      size: v.size,
      grossWt: v.grossWt,
      lessWt: v.lessWt,
      netWt: net,
      purity: v.purity,
      fineWt: fine,
      labourType: v.labourType,
      labour: v.labour,
      stoneCharge: v.stoneCharge,
      fixedSalePrice: v.fixedSalePrice && v.fixedSalePrice > 0 ? v.fixedSalePrice : null,
      note: v.note,
      photoUrl: v.photoUrl ?? null,
      thumbUrl: v.thumbUrl ?? null,
      ...purchase,
    };

    const result = await db.transaction(async (tx) => {
      const [cfg] = await tx.select().from(settings).where(eq(settings.id, 1)).for("update");
      const tagTaken = async (tag: string, exceptId?: number) => {
        const [hit] = await tx
          .select({ id: items.id })
          .from(items)
          .where(sql`upper(${items.tag}) = upper(${tag})`);
        return hit != null && hit.id !== exceptId;
      };

      if (v.id) {
        const [existing] = await tx.select({ id: items.id, tag: items.tag }).from(items).where(eq(items.id, v.id));
        if (!existing) throw new Error(t("Item not found.", "आइटम नहीं मिला।"));
        const tag = v.tag || existing.tag;
        if (tag !== existing.tag && (await tagTaken(tag, v.id))) {
          throw new Error(t(`Tag ${tag} is already on another item.`, `टैग ${tag} पहले से किसी और आइटम पर है।`));
        }
        await tx
          .update(items)
          .set({ ...values, tag, updatedAt: new Date() })
          .where(eq(items.id, v.id));
        return { id: v.id, tag };
      }

      let tag = v.tag;
      if (v.tagAuto || !tag) {
        let n = cfg.tagSeq;
        tag = formatTag(cfg.tagPrefix, n);
        while (await tagTaken(tag)) tag = formatTag(cfg.tagPrefix, ++n);
        await tx.update(settings).set({ tagSeq: n + 1 }).where(eq(settings.id, 1));
      } else if (await tagTaken(tag)) {
        throw new Error(t(`Tag ${tag} is already on another item.`, `टैग ${tag} पहले से किसी और आइटम पर है।`));
      }

      const [row] = await tx
        .insert(items)
        .values({ ...values, tag, createdBy: user.name })
        .returning({ id: items.id, tag: items.tag });
      return row;
    });

    revalidatePath("/", "layout");
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function deleteItem(id: number): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    const [row] = await db.select({ status: items.status }).from(items).where(eq(items.id, id));
    if (!row) return { ok: false, error: t("Item not found.", "आइटम नहीं मिला।") };
    if (row.status !== "stock") {
      return { ok: false, error: t("A sold item cannot be deleted (the bill keeps its record).", "बिका हुआ आइटम डिलीट नहीं होता (बिल का रिकॉर्ड रहता है)।") };
    }
    await db.delete(items).where(eq(items.id, id));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function uploadItemPhoto(formData: FormData): Promise<ActionResult<{ photoUrl: string; thumbUrl: string }>> {
  const t = await getT();
  try {
    await requireUser();
    const photo = formData.get("photo");
    const thumb = formData.get("thumb");
    if (!(photo instanceof File) || !(thumb instanceof File)) return { ok: false, error: t("No photo received.", "फ़ोटो नहीं मिली।") };
    if (!photo.type.startsWith("image/")) return { ok: false, error: t("Please upload an image.", "सिर्फ़ फ़ोटो अपलोड करें।") };
    const [photoUrl, thumbUrl] = await Promise.all([storePhoto(photo, "photo"), storePhoto(thumb, "thumb")]);
    return { ok: true, data: { photoUrl, thumbUrl } };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function addCategory(name: string): Promise<ActionResult<{ name: string }>> {
  const t = await getT();
  try {
    await requireUser();
    const clean = name.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!clean) return { ok: false, error: t("Enter a name.", "नाम डालें।") };
    const preset = presetCategory(clean);
    if (preset) return { ok: true, data: { name: preset } };
    const db = await getDb();
    const s = await loadSettings(db);
    if (!s.extraCategories.includes(clean)) {
      await db
        .update(settings)
        .set({ extraCategories: [...s.extraCategories, clean] })
        .where(eq(settings.id, 1));
    }
    revalidatePath("/", "layout");
    return { ok: true, data: { name: clean } };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
