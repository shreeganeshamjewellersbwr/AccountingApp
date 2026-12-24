import { purityLabel } from "@/lib/calc";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Gem } from "lucide-react";
import { Badge, Card, CardHeader, Divider, Row } from "@/components/ui";
import { salePrice } from "@/lib/calc";
import { fmtDate, fmtDateTime, grams, rs } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { billTypeLabel } from "@/lib/billing";
import { productLabel } from "@/lib/products";
import { leftPcs, leftWt } from "@/lib/stock";
import { makeT } from "@/lib/i18n";
import { getItem } from "@/server/items";
import { basisOf, loadRate } from "@/server/settings";
import { ItemActions } from "./item-actions";

export const metadata: Metadata = { title: "Item" };

export default async function ItemPage({ params }: PageProps<"/goods/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const t = makeT(user.lang);
  const item = await getItem(Number(id));
  if (!item) notFound();
  const category = productLabel(item.category, user.lang);
  const left = leftWt(item);
  const rate = await loadRate();
  const basis = basisOf();
  const price = salePrice(item, rate.rateKg, basis);
  const profit = item.purchasePrice != null ? price.total - item.purchasePrice : null;

  return (
    <>
      <Link href="/goods" className="mb-3 inline-flex items-center gap-1.5 text-[13.5px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {t("Stock", "स्टॉक")}
      </Link>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 animate-fade-up">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge tone="gold" className="num">
              {item.tag}
            </Badge>
            <Badge tone="silver">{billTypeLabel(item.type, user.lang)}</Badge>
            {item.status === "sold" ? (
              <Badge tone="danger">{t("Sold out", "पूरा बिका")}</Badge>
            ) : (
              <Badge tone="success">
                {t("In stock", "स्टॉक में")}
                {item.soldWt > 0 || item.soldPcs > 0 ? ` · ${item.netWt > 0 ? grams(left) : `${leftPcs(item)} ${t("pcs", "पीस")}`} ${t("left", "बचा")}` : ""}
              </Badge>
            )}
            {item.pcs > 1 && (
              <Badge tone="silver">
                {item.pcs} {t("pcs", "पीस")}
              </Badge>
            )}
          </div>
          <h1 className="font-display text-[28px] leading-tight font-semibold">
            {category}
            {item.name && <span className="text-ink-2"> · {item.name}</span>}
          </h1>
        </div>
        <ItemActions item={item} isOwner={user.isOwner} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="overflow-hidden p-2">
            {item.photoUrl ? (
              <a href={item.photoUrl} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.photoUrl} alt={category} className="aspect-square w-full rounded-[14px] object-cover" />
              </a>
            ) : (
              <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-[14px] bg-surface-2 text-muted">
                <Gem className="size-10 text-line-strong" strokeWidth={1.2} />
                <span className="text-[13px]">{t("No photo", "फ़ोटो नहीं है")}</span>
              </div>
            )}
          </Card>
          {item.status === "sold" && item.billId && (
            <Card className="p-4">
              <div className="text-[13px] text-muted">{t("Sale", "बिक्री")}</div>
              <Link href={`/billing/bills/${item.billId}`} className="mt-0.5 block text-[16px] font-semibold text-brand hover:underline">
                {t("Bill", "बिल")} #{item.billNo}
              </Link>
              <div className="text-[13px] text-muted">{fmtDateTime(item.soldAt)}</div>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title={t("Today’s price", "आज की कीमत")}
              subtitle={
                rate.rateKg > 0
                  ? `${t("Rate", "भाव")} ${rs(rate.rateKg)}/kg${rate.stale ? t(" (old)", " (पुराना)") : ""}`
                  : t("Today’s rate not entered", "आज का भाव नहीं डाला")
              }
            />
            <div className="px-4 pt-2 pb-4 sm:px-5">
              {price.fixed ? (
                <Row label={t("Fixed sale price", "फिक्स बिक्री कीमत")} value={rs(price.total)} />
              ) : (
                <>
                  <Row label={`${t("Silver", "चाँदी")} · ${grams(basis === "net" ? item.netWt : item.fineWt)} × ${t("rate", "भाव")}`} value={rs(price.silver)} />
                  <Row
                    label={`${t("Labour", "मज़दूरी")} · ${item.labourType === "fixed" ? t("fixed", "फिक्स") : `${grams(item.netWt)} × ₹${item.labour}`}`}
                    value={rs(price.labour)}
                  />
                  <Row label={t("Stone / meena", "नग / मीना")} value={rs(price.stone)} />
                </>
              )}
              <div className="mt-2 flex items-baseline justify-between rounded-xl bg-brand-50 px-4 py-3">
                <span className="text-[14px] font-medium text-brand">{t("Sale price", "बिक्री कीमत")}</span>
                <span className="num font-display text-[28px] font-semibold text-brand">{rs(price.total)}</span>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title={t("Weight & labour", "वज़न और मज़दूरी")} />
            <div className="grid gap-x-8 px-4 pt-2 pb-4 sm:grid-cols-2 sm:px-5">
              <div>
                <Row label={t("Gross weight", "ग्रॉस वज़न")} value={grams(item.grossWt)} />
                <Row label={t("Less: stones/thread", "कम: नग/धागा")} value={grams(item.lessWt)} />
                {item.supplierNetWt != null && <Row label={t("Purchaser net weight", "खरीद नेट वज़न")} value={grams(item.supplierNetWt)} />}
                <Row label={t("S Net weight", "S नेट वज़न")} value={grams(item.netWt)} strong />
                {item.supplierNetWt != null && (
                  <Row label={t("Difference (S − purchaser)", "फ़र्क (S − खरीद)")} value={`${item.netWt > item.supplierNetWt ? "+" : ""}${grams(Math.round((item.netWt - item.supplierNetWt) * 1000) / 1000)}`} />
                )}
                {(item.soldWt > 0 || item.soldPcs > 0) && (
                  <>
                    <Row label={t("Sold so far", "अब तक बिका")} value={`${grams(item.soldWt)} · ${item.soldPcs} ${t("pcs", "पीस")}`} />
                    <Row label={t("Left", "बचा")} value={`${grams(left)} · ${leftPcs(item)} ${t("pcs", "पीस")}`} strong />
                  </>
                )}
                <Row label={t("Purity", "टंच")} value={purityLabel(item.purity)} />
                {item.secretCode && <Row label={t("Secret code", "सीक्रेट कोड")} value={item.secretCode} />}
                <Row label={t("Fine", "फाइन")} value={grams(item.fineWt)} strong />
              </div>
              <div>
                <Row
                  label={t("Labour type", "मज़दूरी प्रकार")}
                  value={item.labourType === "fixed" ? t("Fixed per piece", "फिक्स प्रति पीस") : t("Per gram", "प्रति ग्राम")}
                />
                <Row label={t("Selling labour", "बिक्री मज़दूरी")} value={`₹${item.labour}${item.labourType === "fixed" ? "" : "/g"}`} />
                <Row label={t("Stone / meena", "नग / मीना")} value={rs(item.stoneCharge)} />
                <Row label={t("Size", "साइज़")} value={item.size || "—"} />
                <Row label={t("Pieces", "पीस")} value={item.pcs} />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title={t("Purchase", "खरीद")} subtitle={user.isOwner ? t("Only the owner sees this", "सिर्फ़ मालिक को दिखता है") : undefined} />
            <div className="grid gap-x-8 px-4 pt-2 pb-4 sm:grid-cols-2 sm:px-5">
              <div>
                <Row label={t("Supplier", "सप्लायर")} value={item.supplier || "—"} />
                <Row label={t("Date", "तारीख")} value={fmtDate(item.purchaseDate)} />
                {user.isOwner && <Row label={t("Purchase bill no.", "खरीद बिल नं.")} value={item.purchaseBillNo || "—"} />}
              </div>
              {user.isOwner && (
                <div>
                  <Row label={t("Purchase rate", "खरीद भाव")} value={item.purchaseRateKg ? `₹${Math.round(item.purchaseRateKg / 10) / 100}/g` : "—"} />
                  <Row label={t("Purchase labour", "खरीद मज़दूरी")} value={item.purchaseLabourG != null ? `₹${item.purchaseLabourG}/g` : "—"} />
                  <Row
                    label={`${t("Cost", "खरीद कीमत")}${item.purchasePriceManual ? t(" (from bill)", " (बिल से)") : ""}`}
                    value={item.purchasePrice != null ? rs(item.purchasePrice) : "—"}
                    strong
                  />
                  <Divider className="my-1.5" />
                  <Row
                    label={t("Profit (at today’s price)", "मुनाफ़ा (आज की कीमत पर)")}
                    value={
                      profit == null ? (
                        "—"
                      ) : (
                        <span className={profit >= 0 ? "text-success" : "text-danger"}>{rs(profit)}</span>
                      )
                    }
                  />
                </div>
              )}
            </div>
          </Card>

          <Card className="px-4 py-3 sm:px-5">
            {item.note && (
              <p className="mb-2 rounded-xl bg-surface-2 px-3 py-2 text-[14px] text-ink-2">
                <span className="text-muted">{t("Note", "नोट")}: </span>
                {item.note}
              </p>
            )}
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-muted">
              <span>
                {t("Added", "जोड़ा")}: {fmtDateTime(item.createdAt)}
                {item.createdBy ? ` · ${item.createdBy}` : ""}
              </span>
              <span>
                {t("Label", "लेबल")}:{" "}
                {item.labelPrintedAt ? `${t("printed", "प्रिंट")} ${fmtDate(item.labelPrintedAt)}` : t("not printed yet", "अभी प्रिंट नहीं")}
              </span>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
