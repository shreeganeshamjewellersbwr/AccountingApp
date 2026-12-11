import "server-only";
import { io } from "next/cache";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonDatabase } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

export type DB = NeonDatabase<typeof schema>;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

/**
 * Production: Neon Postgres (DATABASE_URL) over WebSockets, so transactions work
 * on Vercel functions. Local dev without DATABASE_URL: an embedded PGlite database
 * in ./.data/pglite, migrated automatically. Both speak the same Drizzle API.
 */
const g = globalThis as unknown as { __sgDb?: Promise<DB> };

export async function getDb(): Promise<DB> {
  // Cache Components: database reads are request-time IO, never part of the static shell
  await io();
  g.__sgDb ??= createDb().catch((err) => {
    g.__sgDb = undefined;
    throw err;
  });
  return g.__sgDb;
}

async function createDb(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    neonConfig.webSocketConstructor = ws;
    const pool = new Pool({ connectionString: url });
    return drizzleNeon({ client: pool, schema });
  }

  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Connect a Neon database to this Vercel project.");
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const path = await import("node:path");
  const fs = await import("node:fs");
  const os = await import("node:os");
  // Outside the project on purpose: database writes inside the project folder look like
  // code changes to the dev server's file watcher, which then reloads the open pages.
  const dir = process.env.PGLITE_DIR ?? path.join(os.homedir(), ".sgj-accounting", "pglite");
  fs.mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db as unknown as DB;
}

export { schema };
