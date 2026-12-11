import "server-only";
import { put } from "@vercel/blob";
import { getDb } from "@/db";
import { photos } from "@/db/schema";

/**
 * Stores a (browser-compressed) JPEG and returns a URL for <img src>.
 * With BLOB_READ_WRITE_TOKEN set (Vercel Blob store connected) the file goes to Blob;
 * otherwise it is kept in the database and served from /api/photos/[id].
 */
export async function storePhoto(file: File, kind: "photo" | "thumb"): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > 3 * 1024 * 1024) throw new Error("Photo is too large (max 3 MB).");
  const mime = file.type === "image/webp" ? "image/webp" : "image/jpeg";

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const ext = mime === "image/webp" ? "webp" : "jpg";
    const res = await put(`items/${kind}.${ext}`, bytes, {
      access: "public",
      contentType: mime,
      addRandomSuffix: true,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    });
    return res.url;
  }

  const db = await getDb();
  const [row] = await db.insert(photos).values({ mime, data: bytes }).returning({ id: photos.id });
  return `/api/photos/${row.id}`;
}
