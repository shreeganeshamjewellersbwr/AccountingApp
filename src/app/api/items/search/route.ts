import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { items } from "@/db/schema";
import { getCurrentUser } from "@/server/auth";
import { categoriesMatching } from "@/lib/categories";
import { isShortCode } from "@/lib/barcode";

/** in-stock items for the bill composer: ?q=text  or  ?tag=EXACT (barcode scan) */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const tag = url.searchParams.get("tag")?.trim();
  const q = url.searchParams.get("q")?.trim() ?? "";
  const includeSold = url.searchParams.get("all") === "1";

  const cols = {
    id: items.id,
    tag: items.tag,
    type: items.type,
    category: items.category,
    name: items.name,
    pcs: items.pcs,
    soldWt: items.soldWt,
    soldPcs: items.soldPcs,
    grossWt: items.grossWt,
    netWt: items.netWt,
    purity: items.purity,
    fineWt: items.fineWt,
    labourType: items.labourType,
    labour: items.labour,
    stoneCharge: items.stoneCharge,
    fixedSalePrice: items.fixedSalePrice,
    thumbUrl: items.thumbUrl,
    status: items.status,
    billNo: items.billNo,
  };

  const db = await getDb();
  const stockOnly = includeSold ? undefined : eq(items.status, "stock");

  if (tag) {
    const rows = await db
      .select(cols)
      .from(items)
      .where(and(sql`upper(${items.tag}) = upper(${tag})`))
      .limit(1);
    if (rows.length || !isShortCode(tag)) return Response.json({ items: rows });
    // printed tags hold only the number ("0002" for SG-0002)
    const short = await db
      .select(cols)
      .from(items)
      .where(sql`regexp_replace(${items.tag}, '^\\D*', '') = ${tag}`)
      .orderBy(sql`case when ${items.status} = 'stock' then 0 else 1 end`, desc(items.id))
      .limit(1);
    return Response.json({ items: short });
  }

  if (!q) {
    const rows = await db.select(cols).from(items).where(stockOnly).orderBy(desc(items.id)).limit(12);
    return Response.json({ items: rows });
  }

  const like = `%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  const cats = categoriesMatching(q);
  const rows = await db
    .select(cols)
    .from(items)
    .where(
      and(
        stockOnly,
        or(
          ilike(items.tag, like),
          ilike(items.name, like),
          ilike(items.category, like),
          ...(cats.length ? [inArray(items.category, cats)] : []),
        ),
      ),
    )
    .orderBy(sql`case when upper(${items.tag}) = upper(${q}) then 0 else 1 end`, desc(items.id))
    .limit(20);
  return Response.json({ items: rows });
}
