"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { endSession, startSession } from "@/server/auth";
import { isValidPin } from "@/server/pin";
import { checkPinLimited } from "@/server/pin-guard";
import { safeNextPath } from "@/lib/safe-path";
import { asLang, makeT } from "@/lib/i18n";

export type LoginState = { error?: string } | undefined;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const userId = Number(formData.get("userId"));
  const pin = String(formData.get("pin") ?? "");
  const next = String(formData.get("next") ?? "");
  if (!Number.isSafeInteger(userId) || userId <= 0 || !pin) return { error: "Choose your name and enter your PIN." };
  // PINs are exactly 4 digits; refuse anything else before doing any hashing work
  if (!isValidPin(pin)) return { error: "Enter your 4-digit PIN." };

  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || !u.active) return { error: "This user does not exist." };
  const t = makeT(asLang(u.lang));

  const check = await checkPinLimited(u.id, pin);
  if (!check.ok) {
    if (check.locked) {
      const mins = check.minutes;
      return { error: t(`Too many wrong PINs. Try again in ${mins} min.`, `बहुत बार गलत PIN। ${mins} मिनट बाद फिर कोशिश करें।`) };
    }
    const left = check.left;
    return { error: t(`Wrong PIN. ${left} ${left === 1 ? "try" : "tries"} left.`, `PIN गलत है। ${left} कोशिश बाकी।`) };
  }

  await startSession({ uid: u.id, role: u.role === "owner" ? "owner" : "staff", name: u.name, sv: u.sessionVersion });
  redirect(safeNextPath(next));
}

export async function logout() {
  await endSession();
  redirect("/login");
}
