import "server-only";
import { asc, eq } from "drizzle-orm";
import type { DB } from "@/db";
import { segments, settings } from "@/db/schema";
import { PRICE_MODES, setRegistry, type PriceMode, type PurityOption, type Segment } from "@/lib/segments";

/** reads the shop's segments and purity choices and makes them current for this request */
export async function loadRegistry(db: DB): Promise<{ segments: Segment[]; purity: PurityOption[] }> {
  const [rows, [cfg]] = await Promise.all([
    db.select().from(segments).orderBy(asc(segments.sort), asc(segments.id)),
    db.select({ purity: settings.purityOptions }).from(settings).where(eq(settings.id, 1)),
  ]);
  const list: Segment[] = rows.map((r) => ({
    id: r.id,
    en: r.nameEn,
    hi: r.nameHi,
    price: (PRICE_MODES.includes(r.price as PriceMode) ? r.price : "weight") as PriceMode,
    tag: r.tagPrefix,
    barcode: r.barcode,
    active: r.active,
    sort: r.sort,
  }));
  const purity = (cfg?.purity ?? []).filter((o) => Number.isFinite(o?.value) && o.value > 0);
  setRegistry({ segments: list, purity });
  return { segments: list, purity };
}
