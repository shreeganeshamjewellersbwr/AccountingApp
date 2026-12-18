import { purityLabel } from "@/lib/calc";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Gem, Plus, TriangleAlert, X } from "lucide-react";
import { ItemThumb } from "@/components/item-thumb";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { salePrice } from "@/lib/calc";
import { billTypeLabel, isBillType } from "@/lib/billing";
import { productLabel } from "@/lib/products";
import { leftPcs, leftWt } from "@/lib/stock";
import { makeT } from "@/lib/i18n";
import { grams, rs } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { countWithoutCost, itemTotals, listItems } from "@/server/items";
import { stockSummary } from "@/server/stock";
import { basisOf, loadRate } from "@/server/settings";
import { GoodsFilterBar } from "./filter-bar";
import { PurchaseRates } from "./purchase-rates";

export const metadata: Metadata = { title: "Stock" };

export default async function GoodsPage({ searchParams }: PageProps<"/goods">) {
  const sp = await searchParams;
  const user = await requireUser();
  const t = makeT(user.lang);
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = sp.status === "sold" || sp.status === "all" ? sp.status : "stock";
  const category = typeof sp.category === "string" ? sp.category : "";
  const type = typeof sp.type === "string" && isBillType(sp.type) ? sp.type : "";
  const limit = Math.min(Number(sp.limit) || 60, 2000);

  const rate = await loadRate();
  const basis = basisOf();
  const filter = { q, status, category, type, limit } as const;
  const [{ rows, hasMore }, totals, summary, withoutCost] = await Promise.all([
    listItems(filter),
    itemTotals(filter, rate.rateKg, basis),
    stockSummary(),
    countWithoutCost(),
  ]);
  const summaryRows = summary.filter((r) => !type || r.type === type);
  const lang = user.lang;

  const moreHref = `/goods?${new URLSearchParams({
    ...(q && { q }),
    ...(status !== "stock" && { status }),
    ...(category && { category }),
    ...(type && { type }),
    limit: String(limit + 60),
  })}`;

  return (
    <>
      <PageHeader
        eyebrow={t("Stock", "स्टॉक")}
        title={t("Stock", "स्टॉक")}
        subtitle={t("What came in, what is sold, what is left — bills take the weight out by themselves", "कितना आया, कितना बिका, कितना बचा — बिल बनते ही वज़न अपने आप घटता है")}
        actions={
          <ButtonLink href={`/goods/new${type ? `?type=${type}` : ""}`} size="md">
            <Plus /> {t("Add stock", "स्टॉक जोड़ें")}
          </ButtonLink>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={t("Entries / pieces left", "एंट्री / बचे पीस")}
          value={`${totals.count} / ${totals.pcs}`}
          sub={status === "stock" ? t("In stock", "स्टॉक में") : status === "sold" ? t("Sold", "बिके हुए") : t("All", "सभी")}
        />
        <Stat label={t("Weight left", "बचा वज़न")} value={grams(totals.net)} />
        <Stat label={t("Fine weight", "फाइन वज़न")} value={grams(totals.fine)} />
        <Stat
          label={t("Value at today’s rate", "आज के भाव से कीमत")}
          value={rate.rateKg > 0 ? rs(totals.value) : "—"}
          sub={
            user.isOwner
              ? `${t("Cost", "खरीद")} ${rs(totals.cost)}${totals.missingCost ? t(` · ${totals.missingCost} without cost`, ` · ${totals.missingCost} बिना खरीद कीमत`) : ""}`
              : undefined
          }
          tone="brand"
        />
      </div>

      {withoutCost > 0 && <PurchaseRates missing={withoutCost} />}

      {summaryRows.length > 0 && (
        <Card className="mb-5 overflow-hidden">
          <div className="flex items-baseline justify-between border-b border-line px-5 py-3">
            <h2 className="font-display text-[17px] font-semibold">{t("Stock left by item", "आइटम के हिसाब से बचा स्टॉक")}</h2>
            <span className="text-[12.5px] text-muted">{t("Tap a row to see its entries", "एंट्री देखने के लिए लाइन दबाएँ")}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="num w-full min-w-[560px] text-[14px]">
              <thead>
                <tr className="bg-surface-2 text-left text-[12px] text-muted">
                  <th className="px-5 py-2 font-medium">{t("Type", "प्रकार")}</th>
                  <th className="px-3 py-2 font-medium">{t("Item", "आइटम")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Pcs left", "बचे पीस")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Weight left", "बचा वज़न")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Sold", "बिका")}</th>
                  <th className="px-5 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {summaryRows.map((r) => {
                  const out = r.weighed ? r.leftWt <= 0.0005 : r.leftPcs <= 0;
                  const active = category.toLowerCase() === r.item.toLowerCase() && type === r.type;
                  const href = `/goods?${new URLSearchParams({ type: r.type, category: r.item, ...(out && { status: "all" }) })}`;
                  return (
                    <tr key={`${r.type}|${r.item}`} className={out ? "bg-danger-50/60" : active ? "bg-brand-50/50" : undefined}>
                      <td className="px-5 py-2.5 font-sans text-ink-2">{billTypeLabel(r.type, lang)}</td>
                      <td className="px-3 py-2.5 font-sans font-medium">
                        <Link href={href} scroll={false} className="hover:text-brand hover:underline">
                          {productLabel(r.item, lang)}
                        </Link>
                      </td>
                      <td className={`px-3 py-2.5 text-right ${out ? "text-danger" : ""}`}>{r.leftPcs}</td>
                      <td className={`px-3 py-2.5 text-right font-semibold ${out ? "text-danger" : ""}`}>{r.weighed ? grams(r.leftWt) : "—"}</td>
                      <td className="px-3 py-2.5 text-right text-muted">
                        {r.weighed ? grams(r.soldWt) : `${r.soldPcs} ${t("pcs", "पीस")}`}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        {out ? (
                          <Link
                            href={`/goods/new?${new URLSearchParams({ type: r.type, item: r.item })}`}
                            className="inline-flex items-center gap-1 rounded-full bg-danger px-2.5 py-1 font-sans text-[12px] font-semibold text-white"
                          >
                            <TriangleAlert className="size-3.5" /> {t("Out of stock · Add", "खत्म · जोड़ें")}
                          </Link>
                        ) : (
                          <Link
                            href={`/goods/new?${new URLSearchParams({ type: r.type, item: r.item })}`}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-sans text-[12.5px] text-brand hover:bg-brand-50"
                          >
                            <Plus className="size-3.5" /> {t("Add", "जोड़ें")}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <GoodsFilterBar q={q} status={status} category={category} type={type} />
      {category && (
        <div className="-mt-2 mb-3 flex items-center gap-2 text-[13.5px] text-ink-2">
          {t("Entries of", "इनकी एंट्री:")} <b>{productLabel(category, lang)}</b>
          {type && <span className="text-muted">({billTypeLabel(type, lang)})</span>}
          <Link href={`/goods${type ? `?type=${type}` : ""}`} scroll={false} className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-muted hover:bg-ink/5">
            <X className="size-3.5" /> {t("Show all", "सब दिखाएँ")}
          </Link>
        </div>
      )}

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Gem />}
            title={q || category || type ? t("No stock found", "कोई स्टॉक नहीं मिला") : t("Stock is empty", "अभी स्टॉक खाली है")}
            text={
              q || category || type
                ? t("Try a different search or filter.", "खोज या फ़िल्टर बदलकर देखें।")
                : t(
                    "Add what you bought: type, item, weight, labour and where it came from. Each entry gets a tag to print.",
                    "जो खरीदा वो जोड़ें: प्रकार, आइटम, वज़न, मज़दूरी और कहाँ से आया। हर एंट्री को एक टैग मिलेगा।",
                  )
            }
            action={
              <ButtonLink href="/goods/new">
                <Plus /> {t("Add stock", "स्टॉक जोड़ें")}
              </ButtonLink>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_1fr_1fr_0.8fr_1.1fr_20px] gap-3 border-b border-line bg-surface-2 px-5 py-2.5 text-[12px] font-medium text-muted md:grid">
            <span>{t("Item", "आइटम")}</span>
            <span>{t("Tag", "टैग")}</span>
            <span className="text-right">{t("Left (g)", "बचा (g)")}</span>
            <span className="text-right">{t("Purity", "टंच")}</span>
            <span className="text-right">{t("Today’s price", "आज की कीमत")}</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {rows.map((it) => {
              const price = salePrice(it, rate.rateKg, basis);
              return (
                <li key={it.id}>
                  <Link
                    href={`/goods/${it.id}`}
                    className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 md:grid-cols-[minmax(0,2.2fr)_1fr_1fr_0.8fr_1.1fr_20px] md:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3 max-md:contents">
                      <ItemThumb src={it.thumbUrl} size={52} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[15px] font-medium text-ink">{productLabel(it.category, lang)}</span>
                          <span className="shrink-0 text-[12px] text-muted">{billTypeLabel(it.type, lang)}</span>
                          {it.pcs > 1 && (
                            <Badge tone="silver">
                              {leftPcs(it)}/{it.pcs} {t("pcs", "पीस")}
                            </Badge>
                          )}
                          {it.status === "sold" && (
                            <Badge tone="danger">
                              {t("Sold", "बिका")} #{it.billNo}
                            </Badge>
                          )}
                        </div>
                        <div className="truncate text-[13px] text-muted">
                          {it.name || "—"}
                          <span className="md:hidden">
                            {" "}
                            · <span className="num">{it.tag}</span> · <span className="num">{grams(leftWt(it))}</span> · {purityLabel(it.purity)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="num hidden text-[14px] text-ink-2 md:block">{it.tag}</span>
                    <span className="num hidden text-right text-[14px] md:block">
                      {grams(leftWt(it), false)}
                      {it.soldWt > 0 && <span className="block text-[11.5px] text-muted">{t(`of ${grams(it.netWt, false)}`, `${grams(it.netWt, false)} में से`)}</span>}
                    </span>
                    <span className="num hidden text-right text-[14px] text-ink-2 md:block">{purityLabel(it.purity)}</span>
                    <span className="num text-right">
                      <span className="block text-[15.5px] font-semibold text-ink">{rate.rateKg > 0 || price.fixed ? rs(price.total) : "—"}</span>
                      {price.fixed && <span className="text-[11px] text-gold">{t("Fixed", "फिक्स")}</span>}
                    </span>
                    <ChevronRight className="hidden size-4 text-line-strong transition-transform group-hover:translate-x-0.5 group-hover:text-muted md:block" />
                  </Link>
                </li>
              );
            })}
          </ul>
          {hasMore && (
            <div className="border-t border-line p-3 text-center">
              <ButtonLink href={moreHref} variant="ghost" size="sm" scroll={false}>
                {t("Show more", "और दिखाएँ")}
              </ButtonLink>
            </div>
          )}
        </Card>
      )}

      <Link
        href="/goods/new"
        aria-label={t("Add stock", "स्टॉक जोड़ें")}
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-[0_14px_30px_-10px_rgb(122_35_53/0.85)] transition-transform active:scale-95 lg:hidden"
      >
        <Plus className="size-6" />
      </Link>
    </>
  );
}
