import "server-only";
import { put } from "@vercel/blob";
import { getDb } from "@/db";
import { photos } from "@/db/schema";

/**
 * Stores a (browser-compressed) JPEG and returns a URL for <img src>.
 * With BLOB_READ_WRITE_TOKEN set (Vercel Blob store connected) the file goes to Blob;
 * otherwise it is kept in the database and served from /api/photos/[id].
 */
/** JPEG starts FF D8 FF; WebP is "RIFF" … "WEBP". Anything else is refused. */
function sniffImage(b: Buffer): "image/jpeg" | "image/webp" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function storePhoto(file: File, kind: "photo" | "thumb"): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > 3 * 1024 * 1024) throw new Error("Photo is too large (max 3 MB).");
  // trust the file's own bytes, not the type the browser claims
  const mime = sniffImage(bytes);
  if (!mime) throw new Error("Please upload a JPEG or WebP photo.");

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
