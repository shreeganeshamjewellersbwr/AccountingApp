"use server";

import { LABEL_TEMPLATE_IDS } from "@/lib/label-fields";
import { isValidPriceCode } from "@/lib/price-code";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { settings, users } from "@/db/schema";
import { asLang, type T } from "@/lib/i18n";
import { errorMessage, type ActionResult } from "@/lib/result";
import { requireOwner, requireUser, startSession } from "@/server/auth";
import { hashPin, isValidPin } from "@/server/pin";
import { checkPinLimited } from "@/server/pin-guard";
import { getT } from "@/server/i18n";
import { loadSettings } from "@/server/settings";

const settingsInput = (t: T) =>
  z.object({
  shopName: z.string().trim().min(1, t("Enter the shop name", "दुकान का नाम डालें")).max(80),
  address: z.string().trim().max(200),
  mobile: z.string().trim().max(40),
  footer: z.string().trim().max(120),
  tagPrefix: z
    .string()
    .trim()
    .max(8)
    .regex(/^[A-Za-z0-9-/]*$/, t("Tag prefix: use only English letters, digits or -", "टैग प्रीफ़िक्स में सिर्फ़ अंग्रेज़ी अक्षर, अंक या - रखें")),
  tagSeq: z.number().int().min(1).max(99_999_999),
  defaultPurity: z.number().gt(0).max(100),
  defaultLabourType: z.enum(["per_gram", "fixed"]),
  defaultLabour: z.number().min(0).max(1_000_000),
  pricingBasis: z.enum(["fine", "net"]),
  paperSize: z.enum(["58", "80", "a5"]),
  labelTemplate: z.enum(LABEL_TEMPLATE_IDS),
  priceCode: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(isValidPriceCode, t("Secret code: 10 different English letters, or leave it empty", "गुप्त कोड: 10 अलग-अलग अंग्रेज़ी अक्षर, या खाली छोड़ें")),
  printLang: z.enum(["en", "hi"]),
  importDuty: z.number().min(0).max(60),
});

export async function saveSettings(raw: z.input<ReturnType<typeof settingsInput>>): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const parsed = settingsInput(t).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? t("Please check the details", "जानकारी जाँचें") };
    const db = await getDb();
    await loadSettings(db);
    await db
      .update(settings)
      .set({ ...parsed.data, tagPrefix: parsed.data.tagPrefix.toUpperCase(), updatedAt: new Date() })
      .where(eq(settings.id, 1));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function removeCategory(name: string): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const db = await getDb();
    const s = await loadSettings(db);
    await db
      .update(settings)
      .set({ extraCategories: s.extraCategories.filter((c) => c !== name) })
      .where(eq(settings.id, 1));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function addUser(input: { name: string; role: "owner" | "staff"; pin: string; lang?: string }): Promise<ActionResult> {
  const t = await getT();
  try {
    await requireOwner();
    const name = input.name.trim().slice(0, 60);
    if (!name) return { ok: false, error: t("Enter a name.", "नाम डालें।") };
    if (!isValidPin(input.pin)) return { ok: false, error: t("PIN must be 4 digits.", "PIN 4 अंक का रखें।") };
    const db = await getDb();
    await db.insert(users).values({
      name,
      role: input.role === "owner" ? "owner" : "staff",
      pinHash: await hashPin(input.pin),
      lang: asLang(input.lang),
    });
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

async function activeOwnersExcept(id: number) {
  const db = await getDb();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(users)
    .where(and(eq(users.role, "owner"), eq(users.active, true), ne(users.id, id)));
  return n;
}

export async function updateUser(input: { id: number; name?: string; role?: "owner" | "staff"; active?: boolean }): Promise<ActionResult> {
  const t = await getT();
  try {
    const me = await requireOwner();
    const db = await getDb();
    const [u] = await db.select().from(users).where(eq(users.id, input.id));
    if (!u) return { ok: false, error: t("User not found.", "यूज़र नहीं मिला।") };
    const losingOwner = u.role === "owner" && u.active && (input.role === "staff" || input.active === false);
    if (losingOwner && (await activeOwnersExcept(u.id)) === 0) {
      return { ok: false, error: t("At least one owner must stay active.", "कम से कम एक मालिक चालू रहना चाहिए।") };
    }
    if (u.id === me.id && input.active === false) return { ok: false, error: t("You cannot deactivate yourself.", "आप खुद को बंद नहीं कर सकते।") };
    await db
      .update(users)
      .set({
        ...(input.name?.trim() ? { name: input.name.trim().slice(0, 60) } : {}),
        ...(input.role ? { role: input.role } : {}),
        ...(input.active != null ? { active: input.active } : {}),
        // role / access changes sign the user out everywhere
        ...(input.role || input.active != null ? { sessionVersion: u.sessionVersion + 1 } : {}),
      })
      .where(eq(users.id, u.id));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

/** owner resets anyone's PIN; that user is signed out of other devices */
export async function resetUserPin(input: { id: number; pin: string }): Promise<ActionResult> {
  const t = await getT();
  try {
    const me = await requireOwner();
    if (!isValidPin(input.pin)) return { ok: false, error: t("PIN must be 4 digits.", "PIN 4 अंक का रखें।") };
    const db = await getDb();
    const [u] = await db.select().from(users).where(eq(users.id, input.id));
    if (!u) return { ok: false, error: t("User not found.", "यूज़र नहीं मिला।") };
    const sv = u.sessionVersion + 1;
    await db
      .update(users)
      .set({ pinHash: await hashPin(input.pin), sessionVersion: sv, failedAttempts: 0, lockedUntil: null })
      .where(eq(users.id, u.id));
    if (u.id === me.id) await startSession({ uid: u.id, role: me.role, name: u.name, sv });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

export async function changeMyPin(input: { current: string; next: string }): Promise<ActionResult> {
  const t = await getT();
  try {
    const me = await requireUser();
    if (!isValidPin(input.next)) return { ok: false, error: t("New PIN must be 4 digits.", "नया PIN 4 अंक का रखें।") };
    const db = await getDb();
    const [u] = await db.select().from(users).where(eq(users.id, me.id));
    if (!u) return { ok: false, error: t("User not found.", "यूज़र नहीं मिला।") };
    // same try limit as the login screen, so a left-open session cannot be used to guess the PIN
    const check = await checkPinLimited(u.id, input.current);
    if (!check.ok) {
      return check.locked
        ? { ok: false, error: t(`Too many wrong PINs. Try again in ${check.minutes} min.`, `बहुत बार गलत PIN। ${check.minutes} मिनट बाद कोशिश करें।`) }
        : { ok: false, error: t(`Current PIN is wrong. ${check.left} left.`, `पुराना PIN गलत है। ${check.left} कोशिश बाकी।`) };
    }
    const sv = u.sessionVersion + 1;
    await db.update(users).set({ pinHash: await hashPin(input.next), sessionVersion: sv }).where(eq(users.id, u.id));
    await startSession({ uid: u.id, role: me.role, name: u.name, sv });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}

/** the signed-in user's app language */
export async function setMyLang(lang: string): Promise<ActionResult> {
  const t = await getT();
  try {
    const me = await requireUser();
    const db = await getDb();
    await db.update(users).set({ lang: asLang(lang) }).where(eq(users.id, me.id));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, t) };
  }
}
