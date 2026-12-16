import { and, asc, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { items } from "@/db/schema";
import { isMrpItem } from "@/lib/billing";
import { purityLabel } from "@/lib/calc";
import { findSegment } from "@/lib/segments";
import { loadRegistry } from "@/server/registry";
import { loadRate } from "@/server/settings";

/**
 * Stock still in the shop, for the shop's public website. Open to anyone and read-only.
 * Only what a customer may see: item, design, segment, purity, weight and sale price.
 * Never the purchase price, supplier, purchase bill or notes.
 */
export async function GET(req: Request) {
  const db = await getDb();
  // photos kept in the database are shared through the public photo route, as full links
  const origin = new URL(req.url).origin;
  const pic = (u: string | null) => (!u ? null : u.startsWith("/api/photos/") ? `${origin}/api/public/photo/${u.slice(12)}` : u);
  const [, rate, rows] = await Promise.all([
    loadRegistry(db),
    loadRate(db),
    db
      .select({
        tag: items.tag,
        type: items.type,
        category: items.category,
        name: items.name,
        pcs: items.pcs,
        soldPcs: items.soldPcs,
        netWt: items.netWt,
        soldWt: items.soldWt,
        purity: items.purity,
        labourType: items.labourType,
        labour: items.labour,
        fixedSalePrice: items.fixedSalePrice,
        photoUrl: items.photoUrl,
        thumbUrl: items.thumbUrl,
      })
      .from(items)
      .where(and(eq(items.status, "stock"), ne(items.type, "repair")))
      .orderBy(asc(items.type), asc(items.category), asc(items.id)),
  ]);

  const r2 = (n: number) => Math.round(n * 100) / 100;
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const ratePerG = rate.rateKg > 0 ? rate.rateKg / 1000 : 0;

  const list = rows.flatMap((it) => {
    const pcsLeft = Math.max(0, it.pcs - it.soldPcs);
    const wtLeft = Math.max(0, it.netWt - it.soldWt);
    const mrp = isMrpItem({ type: it.type, netWt: it.netWt });
    if (mrp ? pcsLeft < 1 : wtLeft <= 0) return [];
    const seg = findSegment(it.type);
    const pcs = Math.max(1, pcsLeft);
    // MRP pieces: their price each; by weight: making ₹ per gram (and the price at today's bhav)
    const priceEach = mrp ? r2((it.fixedSalePrice ?? it.labour) / Math.max(1, it.pcs)) : null;
    const makingPerG = mrp ? null : it.labourType === "fixed" ? (it.netWt > 0 ? r2(it.labour / it.netWt) : 0) : r2(it.labour);
    const wtEach = mrp ? null : r3(wtLeft / pcs);
    const todayPriceEach = !mrp && ratePerG > 0 && wtEach ? Math.round(wtEach * (ratePerG + (makingPerG ?? 0))) : null;
    return [
      {
        tag: it.tag,
        segment: seg?.en ?? it.type,
        segmentId: it.type,
        item: it.category,
        design: it.name,
        purity: mrp ? null : purityLabel(it.purity),
        pcs: pcsLeft,
        soldBy: mrp ? "mrp" : "weight",
        weightEach: wtEach,
        weightTotal: mrp ? null : r3(wtLeft),
        makingPerG,
        price: priceEach ?? todayPriceEach,
        photo: pic(it.photoUrl),
        thumb: pic(it.thumbUrl),
      },
    ];
  });

  return Response.json(
    { updatedAt: new Date().toISOString(), silverRatePerG: ratePerG ? r2(ratePerG) : null, items: list },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
