"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { isYmd, todayIST } from "@/lib/dates";
import { cleanMobile, customerKey } from "@/lib/format";
import { errorMessage, type ActionResult } from "@/lib/result";
import { requireOwner, requireUser } from "@/server/auth";
import { getT } from "@/server/i18n";
import type { T } from "@/lib/i18n";

const paymentInput = (t: T) =>
  z.object({
  customerKey: z.string().trim().max(140).optional(),
  customerName: z.string().trim().max(120).default(""),
  mobile: z.string().trim().max(20).default(""),
  amount: z.number().positive(t("Enter the amount", "रकम डालें")).max(100_000_000),
  mode: z.enum(["cash", "upi", "bank"]).default("cash"),
  payDate: z.string().optional(),
  note: z.string().trim().max(300).default(""),
});

/** a customer pays back credit (उधार जमा) */
export async function addPayment(raw: z.input<ReturnType<typeof paymentInput>>): Promise<ActionResult> {
  const t = await getT();
  try {
    const user = await requireUser();
    const parsed = paymentInput(t).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? t("Please check the details", "जानकारी जाँचें") };
    const v = parsed.data;
    const mobile = cleanMobile(v.mobile);
    const key = v.customerKey || customerKey(v.customerName, mobile);
    if (!key) return { ok: false, error: t("Enter the customer’s name or mobile.", "ग्राहक का नाम या मोबाइल डालें।") };
    const today = todayIST();
    const payDate = v.payDate && isYmd(v.payDate) && v.payDate <= today ? v.payDate : today;

    const db = await getDb();
    await db.insert(payments).values({
      customerKey: key,
      customerName: v.customerName,
      mobile,
      amount: Math.round(v.amount),
      mode: v.mode,
      payDate,
      note: v.note,
      createdBy: user.name,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function deletePayment(id: number): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    await db.delete(payments).where(eq(payments.id, id));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
