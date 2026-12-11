"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { endSession, startSession } from "@/server/auth";
import { verifyPin } from "@/server/pin";
import { asLang, makeT } from "@/lib/i18n";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;

export type LoginState = { error?: string } | undefined;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const userId = Number(formData.get("userId"));
  const pin = String(formData.get("pin") ?? "");
  const next = String(formData.get("next") ?? "");
  if (!userId || !pin) return { error: "Choose your name and enter your PIN." };

  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || !u.active) return { error: "This user does not exist." };
  const t = makeT(asLang(u.lang));

  if (u.lockedUntil && u.lockedUntil > new Date()) {
    const mins = Math.ceil((u.lockedUntil.getTime() - Date.now()) / 60000);
    return { error: t(`Too many wrong PINs. Try again in ${mins} min.`, `बहुत बार गलत PIN। ${mins} मिनट बाद फिर कोशिश करें।`) };
  }

  const ok = await verifyPin(pin, u.pinHash);
  if (!ok) {
    const attempts = u.failedAttempts + 1;
    await db
      .update(users)
      .set({
        failedAttempts: attempts >= MAX_ATTEMPTS ? 0 : attempts,
        lockedUntil: attempts >= MAX_ATTEMPTS ? sql`now() + interval '${sql.raw(String(LOCK_MINUTES))} minutes'` : null,
      })
      .where(eq(users.id, u.id));
    const left = MAX_ATTEMPTS - attempts;
    return {
      error:
        left > 0
          ? t(`Wrong PIN. ${left} ${left === 1 ? "try" : "tries"} left.`, `PIN गलत है। ${left} कोशिश बाकी।`)
          : t(`Too many wrong PINs. Try again in ${LOCK_MINUTES} min.`, `बहुत बार गलत PIN। ${LOCK_MINUTES} मिनट बाद कोशिश करें।`),
    };
  }

  await db.update(users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(users.id, u.id));
  await startSession({ uid: u.id, role: u.role === "owner" ? "owner" : "staff", name: u.name, sv: u.sessionVersion });
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
