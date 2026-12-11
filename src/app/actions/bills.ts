"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { billLines, bills, items, settings } from "@/db/schema";
import { BILL_TYPE_IDS, billTotals, lineCalc, rupee } from "@/lib/billing";
import { cleanMobile, customerKey } from "@/lib/format";
import { makeT, type T } from "@/lib/i18n";
import { errorMessage, type ActionResult } from "@/lib/result";
import { todayIST } from "@/lib/dates";
import { requireOwner, requireUser } from "@/server/auth";
import { getT } from "@/server/i18n";

const money = z.number().min(0).max(100_000_000);

const billInput = (tt: T) =>
  z.object({
    customerName: z.string().trim().max(120).default(""),
    mobile: z.string().trim().max(20).default(""),
    lines: z
      .array(
        z.object({
          type: z.enum(BILL_TYPE_IDS),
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

export async function createBill(raw: BillInputType): Promise<ActionResult<{ id: number; billNo: number }>> {
  let tt = makeT("en");
  try {
    const user = await requireUser();
    tt = makeT(user.lang);
    const parsed = billInput(tt).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? tt("Please check the bill", "बिल जाँचें") };
    const v = parsed.data;

    const mobile = cleanMobile(v.mobile);
    if (mobile && mobile.length !== 10) return { ok: false, error: tt("Enter a 10-digit mobile number.", "मोबाइल नंबर 10 अंक का डालें।") };

    v.lines.forEach((l, i) => {
      const c = lineCalc(l);
      if (c.gross <= 0) throw new Error(tt(`Line ${i + 1}: the amount is zero — check weight and rate.`, `लाइन ${i + 1}: रकम शून्य है — वज़न और भाव जाँचें।`));
      if (c.amount < 0) throw new Error(tt(`Line ${i + 1}: the discount is more than the price.`, `लाइन ${i + 1}: छूट कीमत से ज़्यादा है।`));
    });

    const t = billTotals(v.lines, v);
    if (t.due > 0 && !v.customerName && !mobile) {
      return { ok: false, error: tt("Money is still due — enter the customer’s name or mobile.", "पैसे बाकी हैं — ग्राहक का नाम या मोबाइल डालें।") };
    }

    const itemIds = v.lines.map((l) => l.itemId).filter((x): x is number => x != null);
    if (new Set(itemIds).size !== itemIds.length) return { ok: false, error: tt("A stock item was added twice.", "एक स्टॉक आइटम दो बार जोड़ा गया है।") };

    const db = await getDb();
    const result = await db.transaction(async (tx) => {
      const [seq] = await tx.select().from(settings).where(eq(settings.id, 1)).for("update");
      const stock = itemIds.length ? await tx.select().from(items).where(inArray(items.id, itemIds)).for("update") : [];
      const byId = new Map(stock.map((r) => [r.id, r]));
      for (const id of itemIds) {
        const it = byId.get(id);
        if (!it) throw new Error(tt("A stock item on this bill no longer exists.", "बिल का एक स्टॉक आइटम अब नहीं मिला।"));
        if (it.status !== "stock") throw new Error(tt(`${it.tag} is already sold (bill #${it.billNo}).`, `${it.tag} पहले ही बिक चुका है (बिल #${it.billNo})।`));
      }

      const billNo = seq.billSeq;
      const [bill] = await tx
        .insert(bills)
        .values({
          billNo,
          billDate: todayIST(),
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
          createdBy: user.name,
        })
        .returning({ id: bills.id });

      await tx.update(settings).set({ billSeq: billNo + 1 }).where(eq(settings.id, 1));
      await tx.insert(billLines).values(
        v.lines.map((l) => {
          const c = lineCalc(l);
          const it = l.itemId != null ? byId.get(l.itemId) : undefined;
          return {
            billId: bill.id,
            itemId: it?.id ?? null,
            tag: it?.tag ?? "",
            type: l.type,
            product: l.product,
            qty: l.qty,
            weight: l.weight,
            rate: l.rate,
            labour: l.labour,
            discount: c.discount,
            gross: c.gross,
            amount: c.amount,
            cost: it?.purchasePrice ?? null,
          };
        }),
      );
      if (itemIds.length) {
        await tx
          .update(items)
          .set({ status: "sold", billId: bill.id, billNo, soldAt: new Date(), updatedAt: new Date() })
          .where(inArray(items.id, itemIds));
      }
      return { id: bill.id, billNo };
    });

    revalidatePath("/", "layout");
    return { ok: true, data: result };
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
      await tx
        .update(items)
        .set({ status: "stock", billId: null, billNo: null, soldAt: null, updatedAt: new Date() })
        .where(and(eq(items.billId, id), eq(items.status, "sold")));
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, tt) };
  }
}
