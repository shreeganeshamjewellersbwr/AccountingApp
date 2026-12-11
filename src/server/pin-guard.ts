import "server-only";
import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { verifyPin } from "./pin";

/** wrong PINs allowed before each lock */
export const PIN_TRIES = 5;
/** first lock length; each further lock doubles it, up to MAX_LOCK_MINUTES */
const FIRST_LOCK_MINUTES = 5;
const MAX_LOCK_MINUTES = 24 * 60;

export type PinCheck = { ok: true } | { ok: false; locked: true; minutes: number } | { ok: false; locked: false; left: number };

/**
 * Checks a user's PIN with brute-force protection.
 *
 * The try is counted in one atomic UPDATE before the PIN is checked, so tries sent in
 * parallel cannot slip past the limit. Every PIN_TRIES-th wrong try locks the account,
 * and each lock is twice as long as the one before (5, 10, 20 … minutes, at most a day).
 * failed_attempts only goes back to 0 on a correct PIN or an owner's PIN reset.
 */
export async function checkPinLimited(userId: number, pin: string): Promise<PinCheck> {
  const db = await getDb();
  const next = sql`${users.failedAttempts} + 1`;
  const [slot] = await db
    .update(users)
    .set({
      failedAttempts: next,
      // lock as part of the same statement when this try is the last one allowed
      lockedUntil: sql`case when (${next}) % ${PIN_TRIES} = 0
        then now() + make_interval(mins => least(${MAX_LOCK_MINUTES}, ${FIRST_LOCK_MINUTES} * power(2, (${next}) / ${PIN_TRIES} - 1))::int)
        else ${users.lockedUntil} end`,
    })
    .where(and(eq(users.id, userId), or(isNull(users.lockedUntil), lte(users.lockedUntil, sql`now()`))))
    .returning({ attempts: users.failedAttempts, pinHash: users.pinHash, lockedUntil: users.lockedUntil });

  if (!slot) {
    const [u] = await db.select({ lockedUntil: users.lockedUntil }).from(users).where(eq(users.id, userId));
    return { ok: false, locked: true, minutes: minutesLeft(u?.lockedUntil) };
  }

  if (await verifyPin(pin, slot.pinHash)) {
    await db.update(users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(users.id, userId));
    return { ok: true };
  }

  if (slot.attempts % PIN_TRIES === 0) return { ok: false, locked: true, minutes: minutesLeft(slot.lockedUntil) };
  return { ok: false, locked: false, left: PIN_TRIES - (slot.attempts % PIN_TRIES) };
}

function minutesLeft(until: Date | null | undefined): number {
  if (!until) return 1;
  return Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));
}
