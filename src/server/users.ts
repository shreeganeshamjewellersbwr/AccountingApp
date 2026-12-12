import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hashPin, isValidPin } from "./pin";

export type LoginUser = { id: number; name: string; role: string };

/**
 * Lists active users for the login screen. On the very first run (no users),
 * creates the owner account with the PIN from the OWNER_PIN environment variable
 * (local development falls back to 1234).
 */
export async function loginUsers(): Promise<{ users: LoginUser[]; setupError?: string }> {
  const db = await getDb();
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  if (count === 0) {
    const pin = process.env.OWNER_PIN ?? (process.env.NODE_ENV === "production" ? "" : "1234");
    if (!isValidPin(pin)) {
      return {
        users: [],
        setupError: "First run: set OWNER_PIN (4 digits) in the Vercel environment variables, then reload this page.",
      };
    }
    await db.insert(users).values({ name: "Matikant", role: "owner", pinHash: await hashPin(pin) });
  }
  const list = await db
    .select({ id: users.id, name: users.name, role: users.role })
    .from(users)
    .where(eq(users.active, true))
    .orderBy(asc(users.id));
  return { users: list };
}
