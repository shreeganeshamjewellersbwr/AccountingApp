import { getCurrentUser } from "@/server/auth";
import { liveSilver } from "@/server/silver";

/** live market silver for the signed-in shop (polled by the header and home page) */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const data = await liveSilver();
  return Response.json(data, { headers: { "cache-control": "no-store" } });
}
