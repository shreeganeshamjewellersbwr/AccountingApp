"use server";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { billLines, bills, items, settings, stockMoves } from "@/db/schema";
import { billTotals, lineCalc, rupee } from "@/lib/billing";
import { isBillType } from "@/lib/billing";
import { cleanMobile, customerKey } from "@/lib/format";
import { makeT, type T } from "@/lib/i18n";
import { errorMessage, type ActionResult } from "@/lib/result";
import { FIRST_BILL_DATE, isYmd, todayIST } from "@/lib/dates";
import { isSoldOut, lineNeed, planTakes } from "@/lib/stock";
import { requireOwner, requireUser } from "@/server/auth";
import { getT } from "@/server/i18n";

const money = z.number().min(0).max(100_000_000);

const billInput = (tt: T) =>
  z.object({
    /** YYYY-MM-DD; not sent = today for a new bill, unchanged for a saved one */
    billDate: z
      .string()
      .refine((d) => isYmd(d) && d >= FIRST_BILL_DATE, tt("Enter the bill date like 23/12/2026.", "बिल की तारीख ऐसे लिखें: 23/12/2026"))
      .refine((d) => d <= todayIST(), tt("The bill date cannot be after today.", "बिल की तारीख आज के बाद की नहीं हो सकती।"))
      .optional(),
    customerName: z.string().trim().max(120).default(""),
    mobile: z.string().trim().max(20).default(""),
    lines: z
      .array(
        z.object({
          type: z.string().refine(isBillType, "Choose a segment"),
          product: z.string().trim().min(1, tt("Choose a product on every line.", "हर लाइन में प्रोडक्ट चुनें।")).max(80),
          qty: z.number().int(tt("Quantity must be a whole number.", "मात्रा पूरी संख्या हो।")).min(1, tt("Quantity must be at least 1.", "मात्रा कम से कम 1 हो।")).max(10_000),
          weight: z.number().min(0).max(1_000_000),
          rate: money,
          labour: money,
          discount: money,
          itemId: z.number().int().positive().nullable().default(null),
        }),
      )
      .min(1, tt("Add at least one product to the bill.", "बिल में कम से कम एक प्रोडक्ट जोड़ें।"))
      .max(200),
    cash: money.default(0),
    upi: money.default(0),
    bank: money.default(0),
    note: z.string().trim().max(500).default(""),
  });

export type BillInputType = z.input<ReturnType<typeof billInput>>;

type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0];
type BillIn = z.output<ReturnType<typeof billInput>>;

/** checks the typed bill; returns the cleaned mobile and the totals */
function checkBill(v: BillIn, tt: T) {
  const mobile = cleanMobile(v.mobile);
  if (mobile && mobile.length !== 10) throw new Error(tt("Enter a 10-digit mobile number.", "मोबाइल नंबर 10 अंक का डालें।"));
  v.lines.forEach((l, i) => {
    const c = lineCalc(l);
    if (c.gross <= 0) throw new Error(tt(`Line ${i + 1}: the amount is zero — check weight and rate.`, `लाइन ${i + 1}: रकम शून्य है — वज़न और भाव जाँचें।`));
    if (c.amount < 0) throw new Error(tt(`Line ${i + 1}: the discount is more than the price.`, `लाइन ${i + 1}: छूट कीमत से ज़्यादा है।`));
  });
  const t = billTotals(v.lines, v);
  if (t.due > 0 && !v.customerName && !mobile) {
    throw new Error(tt("Money is still due — enter the customer’s name or mobile.", "पैसे बाकी हैं — ग्राहक का नाम या मोबाइल डालें।"));
  }
  const itemIds = v.lines.map((l) => l.itemId).filter((x): x is number => x != null);
  if (new Set(itemIds).size !== itemIds.length) throw new Error(tt("A stock item was added twice.", "एक स्टॉक आइटम दो बार जोड़ा गया है।"));
  return { mobile, t, itemIds };
}

/** the scanned stock items must still have something left */
async function checkScanned(tx: Tx, itemIds: number[], tt: T) {
  const scanned = itemIds.length ? await tx.select().from(items).where(inArray(items.id, itemIds)).for("update") : [];
  const byId = new Map(scanned.map((r) => [r.id, r]));
  for (const id of itemIds) {
    const it = byId.get(id);
    if (!it) throw new Error(tt("A stock item on this bill no longer exists.", "बिल का एक स्टॉक आइटम अब नहीं मिला।"));
    if (it.status !== "stock" || isSoldOut(it)) throw new Error(tt(`${it.tag} is already sold out (bill #${it.billNo}).`, `${it.tag} पहले ही पूरा बिक चुका है (बिल #${it.billNo})।`));
  }
}

/** writes the lines and takes their weight out of stock: the scanned entry first, then the oldest of that type + item */
async function writeLines(tx: Tx, billId: number, billNo: number, lines: BillIn["lines"]) {
  const now = new Date();
  for (const l of lines) {
    const c = lineCalc(l);
    // read again: an earlier line may already have taken from it
    const [tagged] = l.itemId != null ? await tx.select().from(items).where(eq(items.id, l.itemId)) : [];
    const others = await tx
      .select()
      .from(items)
      .where(
        and(
          eq(items.status, "stock"),
          eq(items.type, tagged?.type ?? l.type),
          sql`lower(${items.category}) = lower(${tagged?.category ?? l.product})`,
          ...(tagged ? [sql`${items.id} <> ${tagged.id}`] : []),
        ),
      )
      .orderBy(asc(items.id))
      .for("update");
    const entries = tagged ? [tagged, ...others] : others;
    const { takes } = planTakes(entries, lineNeed(l.qty, l.weight));
    const entryById = new Map(entries.map((e) => [e.id, e]));
    // purchase cost of what was taken, in proportion to weight (or pieces)
    let cost: number | null = null;
    for (const tk of takes) {
      const e = entryById.get(tk.id)!;
      if (e.purchasePrice == null) continue;
      const share = Number(e.netWt) > 0 ? tk.wt / Number(e.netWt) : e.pcs > 0 ? tk.pcs / e.pcs : 0;
      cost = (cost ?? 0) + Number(e.purchasePrice) * share;
    }
    const [line] = await tx
      .insert(billLines)
      .values({
        billId,
        itemId: tagged?.id ?? null,
        tag: tagged?.tag ?? "",
        type: l.type,
        product: l.product,
        qty: l.qty,
        weight: l.weight,
        rate: l.rate,
        labour: l.labour,
        discount: c.discount,
        gross: c.gross,
        amount: c.amount,
        cost: cost != null ? Math.round(cost * 100) / 100 : null,
      })
      .returning({ id: billLines.id });
    for (const tk of takes) {
      const e = entryById.get(tk.id)!;
      const next = { ...e, soldWt: Number(e.soldWt) + tk.wt, soldPcs: e.soldPcs + tk.pcs };
      const out = isSoldOut(next);
      await tx
        .update(items)
        .set({
          soldWt: sql`${items.soldWt} + ${tk.wt}`,
          soldPcs: sql`${items.soldPcs} + ${tk.pcs}`,
          ...(out ? { status: "sold", billId, billNo, soldAt: now } : {}),
          updatedAt: now,
        })
        .where(eq(items.id, tk.id));
      e.soldWt = next.soldWt;
      e.soldPcs = next.soldPcs;
      if (out) e.status = "sold";
      await tx.insert(stockMoves).values({ itemId: tk.id, billId, billLineId: line.id, wt: tk.wt, pcs: tk.pcs });
    }
  }
}

/** puts back into stock everything this bill took out */
async function returnStock(tx: Tx, id: number) {
  const moves = await tx.select().from(stockMoves).where(eq(stockMoves.billId, id));
  const now = new Date();
  for (const m of moves) {
    await tx
      .update(items)
      .set({
        soldWt: sql`greatest(${items.soldWt} - ${m.wt}, 0)`,
        soldPcs: sql`greatest(${items.soldPcs} - ${m.pcs}, 0)`,
        status: "stock",
        billId: sql`case when ${items.billId} = ${id} then null else ${items.billId} end`,
        billNo: sql`case when ${items.billId} = ${id} then null else ${items.billNo} end`,
        soldAt: sql`case when ${items.billId} = ${id} then null else ${items.soldAt} end`,
        updatedAt: now,
      })
      .where(eq(items.id, m.itemId));
  }
  await tx.delete(stockMoves).where(eq(stockMoves.billId, id));
  // bills from before stock-by-weight: their items were marked sold whole
  if (!moves.length) {
    await tx
      .update(items)
      .set({ status: "stock", soldWt: 0, soldPcs: 0, billId: null, billNo: null, soldAt: null, updatedAt: now })
      .where(and(eq(items.billId, id), eq(items.status, "sold")));
  }
}

const header = (v: BillIn, mobile: string, t: ReturnType<typeof billTotals>) => ({
  customerName: v.customerName,
  mobile,
  customerKey: customerKey(v.customerName, mobile),
  itemTotal: t.itemTotal,
  discount: t.discount,
  payable: t.payable,
  cash: rupee(v.cash),
  upi: rupee(v.upi),
  bank: rupee(v.bank),
  due: t.due,
  changeReturned: t.change,
  note: v.note,
});

export async function createBill(raw: BillInputType): Promise<ActionResult<{ id: number; billNo: number }>> {
  let tt = makeT("en");
  try {
    const user = await requireUser();
    tt = makeT(user.lang);
    const parsed = billInput(tt).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? tt("Please check the bill", "बिल जाँचें") };
    const v = parsed.data;
    const { mobile, t, itemIds } = checkBill(v, tt);

    const db = await getDb();
    const result = await db.transaction(async (tx) => {
      const [seq] = await tx.select().from(settings).where(eq(settings.id, 1)).for("update");
      await checkScanned(tx, itemIds, tt);
      const billNo = seq.billSeq;
      const [bill] = await tx
        .insert(bills)
        .values({ billNo, billDate: v.billDate ?? todayIST(), ...header(v, mobile, t), createdBy: user.name })
        .returning({ id: bills.id });
      await tx.update(settings).set({ billSeq: billNo + 1 }).where(eq(settings.id, 1));
      await writeLines(tx, bill.id, billNo, v.lines);
      return { id: bill.id, billNo };
    });

    revalidatePath("/", "layout");
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: errorMessage(err, tt) };
  }
}

/** owner: change a saved bill. Its stock goes back first, then the new lines take theirs; the number stays. */
export async function updateBill(id: number, raw: BillInputType): Promise<ActionResult<{ id: number; billNo: number }>> {
  let tt = makeT("en");
  try {
    const user = await requireOwner();
    tt = makeT(user.lang);
    const parsed = billInput(tt).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? tt("Please check the bill", "बिल जाँचें") };
    const v = parsed.data;
    const { mobile, t, itemIds } = checkBill(v, tt);

    const db = await getDb();
    const result = await db.transaction(async (tx) => {
      const [bill] = await tx.select().from(bills).where(eq(bills.id, id)).for("update");
      if (!bill) throw new Error(tt("Bill not found.", "बिल नहीं मिला।"));
      if (bill.cancelled) throw new Error(tt("A cancelled bill cannot be changed.", "रद्द बिल बदला नहीं जा सकता।"));
      await returnStock(tx, id);
      await tx.delete(billLines).where(eq(billLines.billId, id));
      await checkScanned(tx, itemIds, tt);
      await tx.update(bills).set({ ...header(v, mobile, t), ...(v.billDate ? { billDate: v.billDate } : {}) }).where(eq(bills.id, id));
      await writeLines(tx, id, bill.billNo, v.lines);
      return { id, billNo: bill.billNo };
    });

    revalidatePath("/", "layout");
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: errorMessage(err, tt) };
  }
}

/** owner: remove a bill completely (e.g. a test bill). Its stock goes back; the next bill number follows the last bill left. */
export async function deleteBill(id: number): Promise<ActionResult> {
  const tt = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    await db.transaction(async (tx) => {
      await tx.select().from(settings).where(eq(settings.id, 1)).for("update");
      const [bill] = await tx.select().from(bills).where(eq(bills.id, id)).for("update");
      if (!bill) throw new Error(tt("Bill not found.", "बिल नहीं मिला।"));
      if (!bill.cancelled) await returnStock(tx, id);
      await tx.delete(bills).where(eq(bills.id, id));
      const [{ last }] = await tx.select({ last: sql<number>`coalesce(max(${bills.billNo}), 0)`.mapWith(Number) }).from(bills);
      await tx.update(settings).set({ billSeq: last + 1 }).where(eq(settings.id, 1));
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, tt) };
  }
}

/** cancel: the bill stays (struck through, number kept); stock items on it return to stock */
export async function cancelBill(id: number): Promise<ActionResult> {
  const tt = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    await db.transaction(async (tx) => {
      const [bill] = await tx.select().from(bills).where(eq(bills.id, id)).for("update");
      if (!bill) throw new Error(tt("Bill not found.", "बिल नहीं मिला।"));
      if (bill.cancelled) throw new Error(tt("This bill is already cancelled.", "यह बिल पहले ही रद्द है।"));
      await tx.update(bills).set({ cancelled: true, cancelledAt: new Date() }).where(eq(bills.id, id));
      await returnStock(tx, id);
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, tt) };
  }
}
