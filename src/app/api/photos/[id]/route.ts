import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { photos } from "@/db/schema";
import { getCurrentUser } from "@/server/auth";

export async function GET(_req: Request, ctx: RouteContext<"/api/photos/[id]">) {
  const user = await getCurrentUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("not found", { status: 404 });

  const db = await getDb();
  const [row] = await db.select().from(photos).where(eq(photos.id, id));
  if (!row) return new Response("not found", { status: 404 });

  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mime,
      // photos never change (a new upload gets a new id)
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
