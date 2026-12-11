import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Gem, Plus } from "lucide-react";
import { ItemThumb } from "@/components/item-thumb";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { salePrice } from "@/lib/calc";
import { allCategories, catLabel } from "@/lib/categories";
import { makeT } from "@/lib/i18n";
import { grams, pct, rs } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { itemTotals, listItems } from "@/server/items";
import { basisOf, loadRate, loadSettings } from "@/server/settings";
import { GoodsFilterBar } from "./filter-bar";

export const metadata: Metadata = { title: "Goods" };

export default async function GoodsPage({ searchParams }: PageProps<"/goods">) {
  const sp = await searchParams;
  const user = await requireUser();
  const t = makeT(user.lang);
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = sp.status === "sold" || sp.status === "all" ? sp.status : "stock";
  const category = typeof sp.category === "string" ? sp.category : "";
  const limit = Math.min(Number(sp.limit) || 60, 2000);

  const [settings, rate] = await Promise.all([loadSettings(), loadRate()]);
  const basis = basisOf(settings);
  const filter = { q, status, category, limit } as const;
  const [{ rows, hasMore }, totals] = await Promise.all([listItems(filter), itemTotals(filter, rate.rateKg, basis)]);

  const moreHref = `/goods?${new URLSearchParams({
    ...(q && { q }),
    ...(status !== "stock" && { status }),
    ...(category && { category }),
    limit: String(limit + 60),
  })}`;

  return (
    <>
      <PageHeader
        eyebrow={t("Goods", "स्टॉक")}
        title={t("Goods", "माल प्रबंधन")}
        subtitle={t("Weight, purity, labour and purchase for every piece — priced at today’s rate", "हर पीस का वज़न, टंच, मज़दूरी और खरीद — आज के भाव से कीमत")}
        actions={
          <ButtonLink href="/goods/new" size="md">
            <Plus /> {t("New item", "नया आइटम")}
          </ButtonLink>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={t("Items / pieces", "आइटम / पीस")}
          value={`${totals.count} / ${totals.pcs}`}
          sub={status === "stock" ? t("In stock", "स्टॉक में") : status === "sold" ? t("Sold", "बिके हुए") : t("All", "सभी")}
        />
        <Stat label={t("Net weight", "नेट वज़न")} value={grams(totals.net)} />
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

      <GoodsFilterBar q={q} status={status} category={category} categories={allCategories(settings.extraCategories)} />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Gem />}
            title={q || category ? t("No items found", "कोई आइटम नहीं मिला") : t("Stock is empty", "अभी स्टॉक खाली है")}
            text={
              q || category
                ? t("Try a different search or filter.", "खोज या फ़िल्टर बदलकर देखें।")
                : t(
                    "Take a photo and add the first item — the price appears as soon as you enter weight, purity and labour.",
                    "फ़ोटो लेकर पहला आइटम जोड़ें — वज़न, टंच और मज़दूरी डालते ही कीमत बन जाएगी।",
                  )
            }
            action={
              <ButtonLink href="/goods/new">
                <Plus /> {t("New item", "नया आइटम")}
              </ButtonLink>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_1fr_1fr_0.8fr_1.1fr_20px] gap-3 border-b border-line bg-surface-2 px-5 py-2.5 text-[12px] font-medium text-muted md:grid">
            <span>{t("Item", "आइटम")}</span>
            <span>{t("Tag", "टैग")}</span>
            <span className="text-right">{t("Net (g)", "नेट")}</span>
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
                          <span className="truncate text-[15px] font-medium text-ink">{catLabel(it.category, user.lang)}</span>
                          {it.pcs > 1 && (
                            <Badge tone="silver">
                              {it.pcs} {t("pcs", "पीस")}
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
                            · <span className="num">{it.tag}</span> · <span className="num">{grams(it.netWt)}</span> · {pct(it.purity)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="num hidden text-[14px] text-ink-2 md:block">{it.tag}</span>
                    <span className="num hidden text-right text-[14px] md:block">{grams(it.netWt, false)}</span>
                    <span className="num hidden text-right text-[14px] text-ink-2 md:block">{pct(it.purity)}</span>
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
        aria-label={t("New item", "नया आइटम")}
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-[0_14px_30px_-10px_rgb(122_35_53/0.85)] transition-transform active:scale-95 lg:hidden"
      >
        <Plus className="size-6" />
      </Link>
    </>
  );
}
