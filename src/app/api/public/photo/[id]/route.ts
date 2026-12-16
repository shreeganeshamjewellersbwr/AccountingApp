import { and, eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import { items, photos } from "@/db/schema";

/**
 * A photo of an item still in stock, for the shop website (no login).
 * Any other photo (sold items, anything else) stays private.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/public/photo/[id]">) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("not found", { status: 404 });
  const path = `/api/photos/${id}`;

  const db = await getDb();
  const [used] = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.status, "stock"), or(eq(items.photoUrl, path), eq(items.thumbUrl, path))))
    .limit(1);
  if (!used) return new Response("not found", { status: 404 });

  const [row] = await db.select().from(photos).where(eq(photos.id, id));
  if (!row) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mime,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
