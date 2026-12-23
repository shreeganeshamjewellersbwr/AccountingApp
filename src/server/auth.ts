import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { loadRegistry } from "./registry";
import { SESSION_COOKIE, SESSION_HOURS, signSession, verifySession, type SessionClaims } from "@/lib/session-token";

import { asLang, makeT, type Lang } from "@/lib/i18n";

export type CurrentUser = { id: number; name: string; role: "owner" | "staff"; isOwner: boolean; lang: Lang };

/**
 * Data access layer entry point. Every query and Server Action starts here, so
 * access is checked next to the data (proxy.ts only does an optimistic redirect).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const claims = await verifySession(token);
  if (!claims) return null;
  const db = await getDb();
  // the shop's segments and purity choices are loaded with the user, so every page and action has them
  const [[u]] = await Promise.all([
    db
      .select({ id: users.id, name: users.name, role: users.role, active: users.active, sv: users.sessionVersion, lang: users.lang })
      .from(users)
      .where(eq(users.id, claims.uid)),
    loadRegistry(db),
  ]);
  if (!u || !u.active || u.sv !== claims.sv) return null;
  const role = u.role === "owner" ? "owner" : "staff";
  return { id: u.id, name: u.name, role, isOwner: role === "owner", lang: asLang(u.lang) };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** for owner-only pages (Reports): staff are sent to the home page */
export async function requireOwnerPage(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isOwner) redirect("/");
  return user;
}

export async function requireOwner(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isOwner) throw new Error(makeT(user.lang)("Only the owner can do this.", "यह काम सिर्फ़ मालिक कर सकते हैं।"));
  return user;
}

export async function startSession(claims: SessionClaims) {
  const token = await signSession(claims);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 60 * 60,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
