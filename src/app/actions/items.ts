"use server";

import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { items, settings } from "@/db/schema";
import { purchaseBasis, purchasePrice, weights } from "@/lib/calc";
import { isYmd } from "@/lib/dates";
import { isMrpItem, isStockType, priceMode } from "@/lib/billing";
import { isBillType } from "@/lib/billing";
import { presetsOf } from "@/lib/products";
import { makeT, type T } from "@/lib/i18n";
import { errorMessage, type ActionResult } from "@/lib/result";
import { requireOwner, requireUser } from "@/server/auth";
import { barcodeValue, isShortCode } from "@/lib/barcode";
import { typeTag } from "@/lib/tag-prefix";
import { getT } from "@/server/i18n";
import { storePhoto } from "@/server/photos";
import { basisOf } from "@/server/settings";
import { supplierSaver } from "@/server/suppliers";
import type { RateItem, RateRow } from "@/lib/stock-import";

const optMoney = z.number().min(0).max(100_000_000).nullable().optional();

const itemInput = (t: T) =>
  z.object({
  id: z.number().int().positive().optional(),
  tag: z.string().trim().max(40).default(""),
  tagAuto: z.boolean().default(true),
  type: z.string().refine(isBillType, "Choose a segment").default("925"),
  category: z.string().trim().min(1, t("Choose the item", "आइटम चुनें")).max(80),
  name: z.string().trim().max(120).default(""),
  pcs: z.number().int().min(1).max(9999).default(1),
  size: z.string().trim().max(40).default(""),
  grossWt: z.number({ message: t("Enter the gross weight", "ग्रॉस वज़न डालें") }).min(0).max(1_000_000),
  lessWt: z.number().min(0).max(1_000_000).default(0),
  /** purchaser net weight: owner only, for the reports; no price or cost is calculated from it */
  supplierNetWt: z.number().min(0).max(1_000_000).nullable().optional(),
  purity: z
    .number()
    .gt(0, t("Enter the purity (tunch)", "टंच डालें"))
    .max(100, t("Purity cannot be over 100%", "टंच 100% से ज़्यादा नहीं")),
  secretCode: z.string().trim().max(8, t("The secret code can be 8 letters at most", "सीक्रेट कोड 8 अक्षर तक")).optional(),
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

type ItemInput = z.output<ReturnType<typeof itemInput>>;
type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0];

/** the database values for one entry; purchase details only from the owner */
function entryValues(v: ItemInput, isOwner: boolean, basis: ReturnType<typeof basisOf>, t: T) {
  const { net, fine } = weights(v.grossWt, v.lessWt, v.purity);
  // repairing / other is only typed on bills, never kept as stock
  if (!isStockType(v.type)) throw new Error(t("Repairing / other is typed on the bill, not added to stock.", "रिपेयरिंग / अन्य बिल पर लिखें, स्टॉक में नहीं।"));
  // MRP goods (and a 999 murti sold at MRP) may be counted by pieces only; everything else needs a weight
  const byPiece = ["mrp", "either"].includes(priceMode(v.type)) && v.grossWt === 0;
  if (net <= 0 && !byPiece) throw new Error(t("Enter the net weight.", "नेट वज़न डालें।"));

  const purchase = isOwner
    ? (() => {
        const rate = v.purchaseRateKg ?? null;
        const lab = v.purchaseLabourG ?? null;
        let price = v.purchasePrice ?? null;
        if (!v.purchasePriceManual) {
          price =
            rate != null && rate > 0
              ? purchasePrice({ netWt: net, fineWt: fine, purchaseRateKg: rate, purchaseLabourG: lab ?? 0 }, purchaseBasis(v.type, basis))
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

  return {
    type: v.type,
    // a preset typed in Hindi is stored by its English name, like the bill screen does
    category: presetsOf(v.type).find((x) => x.en.toLowerCase() === v.category.toLowerCase() || x.hi === v.category)?.en ?? v.category,
    name: v.name,
    pcs: v.pcs,
    size: v.size,
    grossWt: v.grossWt,
    lessWt: v.lessWt,
    netWt: net,
    // from staff, or not sent (an old open page) = keep what the entry has
    ...(!isOwner || v.supplierNetWt === undefined ? {} : { supplierNetWt: !byPiece && v.supplierNetWt ? v.supplierNetWt : null }),
    purity: v.purity,
    ...(v.secretCode === undefined ? {} : { secretCode: byPiece ? "" : v.secretCode }),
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
}

async function tagTaken(tx: Tx, tag: string, exceptId?: number) {
  const [hit] = await tx
    .select({ id: items.id })
    .from(items)
    .where(sql`upper(${items.tag}) = upper(${tag})`);
  return hit != null && hit.id !== exceptId;
}

/** another tag (maybe typed by hand, like KHK0012) already has this number in its barcode */
async function barcodeTaken(tx: Tx, tag: string) {
  const code = barcodeValue(tag);
  if (!isShortCode(code)) return false;
  const [hit] = await tx.select({ id: items.id }).from(items).where(sql`regexp_replace(${items.tag}, '^\\D*', '') = ${code}`).limit(1);
  return hit != null;
}

/** adds one entry inside a transaction that has locked the settings row; returns its tag */
async function insertEntry(
  tx: Tx,
  values: ReturnType<typeof entryValues>,
  v: { tag: string; tagAuto: boolean },
  createdBy: string,
  t: T,
) {
  const [cfg] = await tx.select().from(settings).where(eq(settings.id, 1)).for("update");
  let tag = v.tag;
  if (v.tagAuto || !tag) {
    let n = cfg.tagSeq;
    // letters by type, numbers from the one shared counter (the barcode carries only the number)
    tag = typeTag(values.type, n, cfg.tagPrefix);
    while ((await tagTaken(tx, tag)) || (await barcodeTaken(tx, tag))) tag = typeTag(values.type, ++n, cfg.tagPrefix);
    await tx.update(settings).set({ tagSeq: n + 1 }).where(eq(settings.id, 1));
  } else if (await tagTaken(tx, tag)) {
    throw new Error(t(`Tag ${tag} is already on another item.`, `टैग ${tag} पहले से किसी और आइटम पर है।`));
  }
  const [row] = await tx
    .insert(items)
    .values({ ...values, tag, createdBy })
    .returning({ id: items.id, tag: items.tag });
  return row;
}

export async function saveItem(raw: ItemInputType): Promise<ActionResult<{ id: number; tag: string }>> {
  let t = makeT("en");
  try {
    const user = await requireUser();
    t = makeT(user.lang);
    const parsed = itemInput(t).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? t("Please check the details", "जानकारी जाँचें") };
    const v = parsed.data;

    const db = await getDb();
    const values = entryValues(v, user.isOwner, basisOf(), t);

    const result = await db.transaction(async (tx) => {
      const supplierOf = supplierSaver(tx);
      if (v.id) {
        const [existing] = await tx
          .select({ id: items.id, tag: items.tag, type: items.type, supplier: items.supplier, soldWt: items.soldWt, soldPcs: items.soldPcs })
          .from(items)
          .where(eq(items.id, v.id))
          .for("update");
        if (!existing) throw new Error(t("Item not found.", "आइटम नहीं मिला।"));
        // part of it is on bills: keep what was sold possible
        const sold = existing.soldWt > 0 || existing.soldPcs > 0;
        if (sold && values.type !== existing.type) {
          throw new Error(t("Part of this item is already sold, so its segment cannot change.", "इस आइटम का कुछ हिस्सा बिक चुका है, इसलिए सेगमेंट नहीं बदल सकता।"));
        }
        if (sold && (values.netWt + 0.0005 < existing.soldWt || values.pcs < existing.soldPcs)) {
          throw new Error(
            t(
              `Already sold: ${existing.soldWt} g / ${existing.soldPcs} pcs. The weight and pieces cannot be less than that.`,
              `पहले ही बिक चुका: ${existing.soldWt} g / ${existing.soldPcs} पीस। वज़न और पीस इससे कम नहीं हो सकते।`,
            ),
          );
        }
        const tag = v.tag || existing.tag;
        if (tag !== existing.tag && (await tagTaken(tx, tag, v.id))) {
          throw new Error(t(`Tag ${tag} is already on another item.`, `टैग ${tag} पहले से किसी और आइटम पर है।`));
        }
        // an unchanged supplier stays as it is, also one taken off the list
        if (values.supplier !== existing.supplier) values.supplier = await supplierOf(values.supplier);
        await tx
          .update(items)
          .set({ ...values, tag, updatedAt: new Date() })
          .where(eq(items.id, v.id));
        return { id: v.id, tag };
      }
      values.supplier = await supplierOf(values.supplier);
      return insertEntry(tx, values, v, user.name, t);
    });

    revalidatePath("/", "layout");
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

/** rows read from an Excel / CSV sheet; all are added, or none if any row is wrong */
export async function importItems(
  rows: (Omit<ItemInputType, "id" | "photoUrl" | "thumbUrl"> & { row: number })[],
): Promise<ActionResult<{ count: number; first: string; last: string }>> {
  let t = makeT("en");
  try {
    const user = await requireUser();
    t = makeT(user.lang);
    if (!Array.isArray(rows) || rows.length === 0) return { ok: false, error: t("No rows to add.", "जोड़ने को कोई लाइन नहीं।") };
    if (rows.length > 2000) return { ok: false, error: t("Up to 2000 rows at a time.", "एक बार में 2000 लाइन तक।") };

    const db = await getDb();
    const basis = basisOf();
    const prepared: { v: ItemInput; values: ReturnType<typeof entryValues>; at: string }[] = [];
    for (const r of rows) {
      const parsed = itemInput(t).safeParse({ ...r, id: undefined, photoUrl: null, thumbUrl: null });
      const at = t(`Row ${r.row}`, `लाइन ${r.row}`);
      if (!parsed.success) return { ok: false, error: `${at}: ${parsed.error.issues[0]?.message ?? ""}` };
      try {
        prepared.push({ v: parsed.data, values: entryValues(parsed.data, user.isOwner, basis, t), at });
      } catch (e) {
        return { ok: false, error: `${at}: ${errorMessage(e, t)}` };
      }
    }

    const tags = await db.transaction(async (tx) => {
      const out: string[] = [];
      const supplierOf = supplierSaver(tx);
      for (const p of prepared) {
        try {
          p.values.supplier = await supplierOf(p.values.supplier);
          out.push((await insertEntry(tx, p.values, p.v, user.name, t)).tag);
        } catch (e) {
          throw new Error(`${p.at}: ${errorMessage(e, t)}`);
        }
      }
      return out;
    });

    revalidatePath("/", "layout");
    return { ok: true, data: { count: tags.length, first: tags[0], last: tags[tags.length - 1] } };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function deleteItem(id: number): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    const [row] = await db.select({ status: items.status, soldWt: items.soldWt, soldPcs: items.soldPcs }).from(items).where(eq(items.id, id));
    if (!row) return { ok: false, error: t("Item not found.", "आइटम नहीं मिला।") };
    if (row.status !== "stock" || row.soldWt > 0 || row.soldPcs > 0) {
      return { ok: false, error: t("A sold (or partly sold) item cannot be deleted: its bills keep the record. Delete or edit those bills first.", "बिका हुआ (या थोड़ा बिका) आइटम डिलीट नहीं होता: बिल में रिकॉर्ड है। पहले वो बिल हटाएँ या बदलें।") };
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

/** owner: stock entries still without a purchase cost or supplier, for the "Purchase rates" Excel */
export async function itemsWithoutCost(): Promise<ActionResult<RateItem[]>> {
  let t = makeT("en");
  try {
    const user = await requireOwner();
    t = makeT(user.lang);
    const db = await getDb();
    const rows = await db
      .select({
        tag: items.tag,
        type: items.type,
        category: items.category,
        name: items.name,
        pcs: items.pcs,
        netWt: items.netWt,
        supplierNetWt: items.supplierNetWt,
        labour: items.labour,
        labourType: items.labourType,
        supplier: items.supplier,
        purchaseDate: items.purchaseDate,
        purchaseBillNo: items.purchaseBillNo,
      })
      .from(items)
      .where(and(eq(items.status, "stock"), or(isNull(items.purchasePrice), eq(items.supplier, ""))))
      .orderBy(asc(items.type), asc(items.id))
      .limit(5000);
    return { ok: true, data: rows.map(({ labour, labourType, ...r }) => ({ ...r, byPiece: isMrpItem(r), sellingLabourG: labourType === "per_gram" ? labour : null })) };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

/** owner: the filled "Purchase rates" Excel (rates, supplier, date, bill no); all rows are saved, or none if any is wrong */
export async function savePurchaseRates(rows: RateRow[]): Promise<ActionResult<{ count: number }>> {
  let t = makeT("en");
  try {
    const user = await requireOwner();
    t = makeT(user.lang);
    if (!Array.isArray(rows) || rows.length === 0) return { ok: false, error: t("Nothing is filled in the file.", "फ़ाइल में कुछ नहीं भरा।") };
    if (rows.length > 5000) return { ok: false, error: t("Up to 5000 rows at a time.", "एक बार में 5000 लाइन तक।") };
    const money = (v: unknown) => (v == null ? null : typeof v === "number" && Number.isFinite(v) && v > 0 && v < 100_000_000 ? v : NaN);

    const db = await getDb();
    const basis = basisOf();
    const count = await db.transaction(async (tx) => {
      let n = 0;
      const supplierOf = supplierSaver(tx);
      for (const r of rows) {
        const at = t(`Row ${r.row} (${r.tag})`, `लाइन ${r.row} (${r.tag})`);
        // supplier / date / bill no: only what was filled; empty keeps what the entry has
        const details: { supplier?: string; purchaseDate?: string; purchaseBillNo?: string; supplierNetWt?: number; labour?: number; labourType?: string } = {
          ...(typeof r.supplier === "string" && r.supplier.trim() ? { supplier: r.supplier.trim().slice(0, 120) } : {}),
          ...(r.purchaseDate && isYmd(r.purchaseDate) ? { purchaseDate: r.purchaseDate } : {}),
          ...(typeof r.purchaseBillNo === "string" && r.purchaseBillNo.trim() ? { purchaseBillNo: r.purchaseBillNo.trim().slice(0, 60) } : {}),
        };
        const rate = money(r.purchaseRateKg);
        const typedLab = r.purchaseLabourG === 0 ? 0 : money(r.purchaseLabourG);
        const sell = money(r.sellingLabourG);
        const perPc = money(r.pricePerPc);
        const snet = money(r.supplierNetWt);
        if ([rate, typedLab, sell, perPc, snet].some((v) => Number.isNaN(v)) || typeof r.tag !== "string") throw new Error(`${at}: ${t("check the numbers", "नंबर जाँचें")}`);
        const [it] = await tx
          .select()
          .from(items)
          .where(sql`upper(${items.tag}) = upper(${r.tag})`)
          .for("update");
        if (!it) throw new Error(`${at}: ${t("no stock with this tag", "इस टैग का स्टॉक नहीं मिला")}`);
        if (!isMrpItem(it)) {
          if (snet) details.supplierNetWt = snet;
          if (sell && (sell !== it.labour || it.labourType !== "per_gram")) Object.assign(details, { labour: sell, labourType: "per_gram" });
        }
        if (details.supplier && details.supplier !== it.supplier) details.supplier = await supplierOf(details.supplier);
        // the file comes with what is already known: only real changes are saved and counted
        for (const k of Object.keys(details) as (keyof typeof details)[]) if (details[k] === it[k]) delete details[k];
        const lab = typedLab ?? it.purchaseLabourG ?? 0;
        if (!rate && !perPc) {
          if (!Object.keys(details).length) continue;
          await tx.update(items).set({ ...details, updatedAt: new Date() }).where(eq(items.id, it.id));
        } else if (isMrpItem(it)) {
          if (!perPc) throw new Error(`${at}: ${t("sold at MRP: fill the Purchase Price (₹ per pc)", "MRP पर बिकता है: खरीद कीमत (₹ प्रति पीस) भरें")}`);
          const price = Math.round(perPc * Math.max(1, it.pcs) * 100) / 100;
          await tx
            .update(items)
            .set({ ...details, purchaseRateKg: null, purchaseLabourG: null, purchasePrice: price, purchasePriceManual: true, updatedAt: new Date() })
            .where(eq(items.id, it.id));
        } else {
          if (!rate) throw new Error(`${at}: ${t("sold by weight: fill the Purchase Rate (₹ per g)", "वज़न से बिकता है: खरीद रेट (₹ प्रति ग्राम) भरें")}`);
          const price = purchasePrice({ netWt: it.netWt, fineWt: it.fineWt, purchaseRateKg: rate, purchaseLabourG: lab }, purchaseBasis(it.type, basis));
          await tx
            .update(items)
            .set({ ...details, purchaseRateKg: rate, purchaseLabourG: lab || null, purchasePrice: price, purchasePriceManual: false, updatedAt: new Date() })
            .where(eq(items.id, it.id));
        }
        n++;
      }
      return n;
    });

    revalidatePath("/", "layout");
    return { ok: true, data: { count } };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
