// Applies the SQL migrations in ./drizzle to the Neon database.
// Runs before `next build` on Vercel; skipped when no DATABASE_URL is set
// (local development uses PGlite, which migrates itself on first use).
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";
import ws from "ws";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!url) {
  console.log("[migrate] DATABASE_URL not set; skipping (local PGlite migrates on first use).");
  process.exit(0);
}

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: url });

try {
  await migrate(drizzle({ client: pool }), { migrationsFolder: "./drizzle" });
  console.log("[migrate] database is up to date.");
} catch (err) {
  console.error("[migrate] failed:", err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
