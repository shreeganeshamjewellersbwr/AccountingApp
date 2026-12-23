import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Gem, Plus, TriangleAlert, X } from "lucide-react";
import { ItemThumb } from "@/components/item-thumb";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Stat, cn } from "@/components/ui";
import { purityLabel, salePrice } from "@/lib/calc";
import { billTypeLabel, isBillType } from "@/lib/billing";
import { productLabel } from "@/lib/products";
import { leftPcs, leftWt } from "@/lib/stock";
import { makeT } from "@/lib/i18n";
import { fmtDate, grams, rs } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { countWithoutCost, itemTotals, listItems } from "@/server/items";
import { stockSummary } from "@/server/stock";
import { basisOf, loadRate } from "@/server/settings";
import { GoodsFilterBar } from "./filter-bar";
import { PurchaseRates } from "./purchase-rates";
import { readStockFilters, stockHref } from "./stock-filters";

export const metadata: Metadata = { title: "Stock" };

const COLS = "md:grid-cols-[96px_minmax(0,1.7fr)_minmax(0,1fr)_70px_110px_64px_96px_110px_16px]";

export default async function GoodsPage({ searchParams }: PageProps<"/goods">) {
  const sp = await searchParams;
  const user = await requireUser();
  const t = makeT(user.lang);
  const f = readStockFilters(sp);
  const type = f.type && isBillType(f.type) ? f.type : "";
  const limit = Math.min(Number(sp.limit) || 60, 2000);

  const rate = await loadRate();
  const basis = basisOf();
  const filter = { q: f.q, status: f.status, category: f.category, type, from: f.from, to: f.to, sort: f.sort, limit } as const;
  const [{ rows, hasMore }, totals, summary, withoutCost] = await Promise.all([
    listItems(filter),
    itemTotals(filter, rate.rateKg, basis),
    f.view === "items" ? stockSummary() : Promise.resolve([]),
    countWithoutCost(),
  ]);
  const summaryRows = summary.filter((r) => !type || r.type === type);
  const lang = user.lang;
  const filtered = !!(f.q || type || f.category || f.from || f.to);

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
          sub={f.status === "stock" ? t("Available", "उपलब्ध") : f.status === "sold" ? t("Not available", "उपलब्ध नहीं") : t("All", "सभी")}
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

      <GoodsFilterBar filters={{ ...f, type }} />

      {f.category && (
        <div className="-mt-1 mb-3 flex items-center gap-2 text-[13.5px] text-ink-2">
          {t("Entries of", "इनकी एंट्री:")} <b>{productLabel(f.category, lang)}</b>
          {type && <span className="text-muted">({billTypeLabel(type, lang)})</span>}
          <Link href={stockHref({ ...f, category: "" })} scroll={false} className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-muted hover:bg-ink/5">
            <X className="size-3.5" /> {t("Show all", "सब दिखाएँ")}
          </Link>
        </div>
      )}

      {f.view === "items" ? (
        <Card className="overflow-hidden">
          <div className="flex items-baseline justify-between border-b border-line px-5 py-3">
            <h2 className="font-display text-[17px] font-semibold">{t("Stock left by item", "आइटम के हिसाब से बचा स्टॉक")}</h2>
            <span className="text-[12.5px] text-muted">{t("Tap an item to see its entries", "एंट्री देखने के लिए आइटम दबाएँ")}</span>
          </div>
          {summaryRows.length === 0 ? (
            <p className="px-5 py-10 text-center text-[14.5px] text-muted">{t("No stock yet.", "अभी कोई स्टॉक नहीं।")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="num w-full min-w-[560px] text-[14px]">
                <thead>
                  <tr className="bg-surface-2 text-left text-[12px] text-muted">
                    <th className="px-5 py-2 font-medium">{t("Segment", "सेगमेंट")}</th>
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
                    const href = stockHref({ ...f, view: "list", type: r.type, category: r.item, status: out ? "all" : f.status });
                    const add = `/goods/new?${new URLSearchParams({ type: r.type, item: r.item })}`;
                    return (
                      <tr key={`${r.type}|${r.item}`} className={out ? "bg-danger-50/50" : undefined}>
                        <td className="px-5 py-2.5 font-sans text-ink-2">{billTypeLabel(r.type, lang)}</td>
                        <td className="px-3 py-2.5 font-sans font-medium">
                          <Link href={href} scroll={false} className="hover:text-brand hover:underline">
                            {productLabel(r.item, lang)}
                          </Link>
                        </td>
                        <td className={cn("px-3 py-2.5 text-right", out && "text-danger")}>{r.leftPcs}</td>
                        <td className={cn("px-3 py-2.5 text-right font-semibold", out && "text-danger")}>{r.weighed ? grams(r.leftWt) : "—"}</td>
                        <td className="px-3 py-2.5 text-right text-muted">{r.weighed ? grams(r.soldWt) : `${r.soldPcs} ${t("pcs", "पीस")}`}</td>
                        <td className="px-5 py-2.5 text-right">
                          <Link
                            href={add}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-sans text-[12.5px] font-semibold",
                              out ? "bg-danger text-white" : "text-brand hover:bg-brand-50",
                            )}
                          >
                            {out ? <TriangleAlert className="size-3.5" /> : <Plus className="size-3.5" />}
                            {out ? t("Out of stock · Add", "खत्म · जोड़ें") : t("Add", "जोड़ें")}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Gem />}
            title={filtered || f.status !== "stock" ? t("No stock found", "कोई स्टॉक नहीं मिला") : t("Stock is empty", "अभी स्टॉक खाली है")}
            text={
              filtered || f.status !== "stock"
                ? t("Try a different search or filter.", "खोज या फ़िल्टर बदलकर देखें।")
                : t(
                    "Add what you bought: segment, item, weight, labour and supplier. Each entry gets a tag to print.",
                    "जो खरीदा वो जोड़ें: सेगमेंट, आइटम, वज़न, मज़दूरी और सप्लायर। हर एंट्री को एक टैग मिलेगा।",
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
          <div className={cn("hidden gap-3 border-b border-line bg-surface-2 px-5 py-2.5 text-[12px] font-medium text-muted md:grid", COLS)}>
            <span>{t("Tag", "टैग")}</span>
            <span>{t("Item", "आइटम")}</span>
            <span>{t("Supplier", "सप्लायर")}</span>
            <span className="text-right">{t("Pcs", "पीस")}</span>
            <span className="text-right">{t("Weight left", "बचा वज़न")}</span>
            <span className="text-right">{t("Purity", "टंच")}</span>
            <span className="text-right">{t("Added", "जोड़ा")}</span>
            <span className="text-right">{t("Today’s price", "आज की कीमत")}</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {rows.map((it) => {
              const price = salePrice(it, rate.rateKg, basis);
              const left = leftWt(it);
              const soldOut = it.status === "sold";
              const partSold = !soldOut && (it.soldWt > 0 || it.soldPcs > 0);
              const state = soldOut ? (
                <Badge tone="danger">
                  {t("Sold", "बिका")}
                  {it.billNo ? ` #${it.billNo}` : ""}
                </Badge>
              ) : partSold ? (
                <Badge tone="warn">{t("Part sold", "कुछ बिका")}</Badge>
              ) : null;
              return (
                <li key={it.id}>
                  <Link
                    href={`/goods/${it.id}`}
                    className={cn(
                      "group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-3 transition-colors hover:bg-surface-2 md:px-5",
                      COLS,
                      soldOut && "bg-ink/[0.02] text-muted",
                    )}
                  >
                    {/* computers: one column each */}
                    <span className="num hidden text-[14px] font-semibold text-ink md:block">{it.tag}</span>
                    <span className="hidden min-w-0 items-center gap-2 md:flex">
                      {it.thumbUrl && <ItemThumb src={it.thumbUrl} size={32} />}
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[14.5px] font-medium text-ink">{productLabel(it.category, lang)}</span>
                          <Badge tone="silver" className="px-2 text-[11.5px]">
                            {billTypeLabel(it.type, lang)}
                          </Badge>
                          {state}
                        </span>
                        {it.name && <span className="block truncate text-[12.5px] text-muted">{it.name}</span>}
                      </span>
                    </span>
                    <span className="hidden truncate text-[13.5px] text-ink-2 md:block">{it.supplier || "—"}</span>
                    <span className="num hidden text-right text-[14px] md:block">{it.pcs > 1 ? `${leftPcs(it)}/${it.pcs}` : it.pcs}</span>
                    <span className="num hidden text-right text-[14px] md:block">
                      {it.netWt > 0 ? grams(left) : "—"}
                      {it.soldWt > 0 && <span className="block text-[11.5px] text-muted">{t(`of ${grams(it.netWt)}`, `${grams(it.netWt)} में से`)}</span>}
                    </span>
                    <span className="num hidden text-right text-[14px] text-ink-2 md:block">{it.netWt > 0 ? purityLabel(it.purity) : "—"}</span>
                    <span className="num hidden text-right text-[13px] text-ink-2 md:block">{fmtDate(it.createdAt)}</span>

                    {/* phones: two lines */}
                    <span className="min-w-0 md:hidden">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[15px] font-medium text-ink">{productLabel(it.category, lang)}</span>
                        <Badge tone="silver" className="px-2 text-[11.5px]">
                          {billTypeLabel(it.type, lang)}
                        </Badge>
                        {state}
                      </span>
                      <span className="num block truncate text-[12.5px] text-muted">
                        <b className="font-semibold text-ink-2">{it.tag}</b>
                        {it.netWt > 0 && ` · ${grams(left)} · ${purityLabel(it.purity)}`}
                        {it.pcs > 1 && ` · ${leftPcs(it)}/${it.pcs} ${t("pcs", "पीस")}`}
                        {` · ${fmtDate(it.createdAt)}`}
                      </span>
                    </span>

                    <span className="num text-right">
                      <span className="block text-[15px] font-semibold text-ink">{rate.rateKg > 0 || price.fixed ? rs(price.total) : "—"}</span>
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
              <ButtonLink href={stockHref(f, { limit: String(limit + 60) })} variant="ghost" size="sm" scroll={false}>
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
