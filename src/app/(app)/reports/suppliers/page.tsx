import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { Card, EmptyState, cn } from "@/components/ui";
import { fmtDate, grams, rs } from "@/lib/format";
import { ReportDates } from "@/components/date-range";
import { NO_SUPPLIER } from "@/lib/suppliers";
import { readRange, todayIST } from "@/lib/dates";
import { requireOwnerPage } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { supplierPurchases } from "@/server/reports";
import { ReportsHeader } from "../shared";

export const metadata: Metadata = { title: "Suppliers" };

export default async function SuppliersPage({ searchParams }: PageProps<"/reports/suppliers">) {
  const sp = await searchParams;
  const user = await requireOwnerPage();
  const t = makeT(user.lang);
  if (!user.isOwner) {
    return (
      <>
        <ReportsHeader title={t("Purchases by supplier", "सप्लायर के हिसाब से खरीद")} />
        <Card>
          <EmptyState
            icon={<Lock />}
            title={t("Owner only", "सिर्फ़ मालिक के लिए")}
            text={t("Only the owner can see purchase prices.", "खरीद की कीमतें सिर्फ़ मालिक देख सकते हैं।")}
          />
        </Card>
      </>
    );
  }
  const { from, to } = readRange(sp);
  const rows = await supplierPurchases(from || undefined, to || undefined);

  return (
    <>
      <ReportsHeader
        title={t("Purchases by supplier", "सप्लायर के हिसाब से खरीद")}
        subtitle={
          from || to
            ? `${t("Purchase date", "खरीद तारीख")} ${from ? fmtDate(from) : "…"} – ${fmtDate(to || todayIST())}`
            : t("All items (sold and in stock)", "सभी आइटम (बिके और स्टॉक वाले)")
        }
      />
      <ReportDates from={from} to={to} />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="num w-full min-w-[860px] text-[13.5px]">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-left text-[12px] text-muted">
                <th className="px-5 py-2.5 font-medium">{t("Supplier / karigar", "सप्लायर / कारीगर")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Items", "आइटम")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("In stock", "स्टॉक में")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Purchaser net (g)", "खरीद नेट (g)")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("S net (g)", "S नेट (g)")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Difference (g)", "फ़र्क (g)")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Fine (g)", "फाइन")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Total cost", "खरीद कुल")}</th>
                <th className="px-5 py-2.5 text-right font-medium">{t("Last purchase", "अंतिम खरीद")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.supplier} className="hover:bg-surface-2">
                  <td className="px-5 py-2.5">
                    {r.supplier === "—" ? (
                      <Link href={`/goods?status=all&supplier=${NO_SUPPLIER}`} className="text-muted hover:text-brand">
                        {t("No name entered", "नाम नहीं लिखा")}
                      </Link>
                    ) : (
                      <Link href={`/goods?status=all&supplier=${encodeURIComponent(r.supplier)}`} className="font-medium hover:text-brand">
                        {r.supplier}
                      </Link>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">{r.count}</td>
                  <td className="px-3 py-2.5 text-right">{r.inStock}</td>
                  <td className="px-3 py-2.5 text-right">
                    {r.withPurchaserNet ? grams(r.purchaserNet, false) : "—"}
                    {r.withPurchaserNet > 0 && r.weighed > r.withPurchaserNet && (
                      <div className="text-[11px] text-muted">
                        {t(`${r.weighed - r.withPurchaserNet} not filled`, `${r.weighed - r.withPurchaserNet} बाकी`)}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">{grams(r.net, false)}</td>
                  <td className={cn("px-3 py-2.5 text-right", r.withPurchaserNet > 0 && r.difference < -0.0005 && "font-semibold text-danger")}>
                    {r.withPurchaserNet ? `${r.difference > 0.0005 ? "+" : ""}${grams(r.difference, false)}` : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right">{grams(r.fine, false)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {rs(r.cost)}
                    {r.missingCost > 0 && (
                      <div className="text-[11px] font-normal text-muted">
                        {r.missingCost} {t("without cost", "बिना कीमत")}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-2.5 text-right text-ink-2">{fmtDate(r.lastDate)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-muted">
                    {t("No purchases found.", "कोई खरीद नहीं मिली।")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-2 px-1 text-[12.5px] text-muted">
        {t("Difference = S net − purchaser net, only for entries where the purchaser net weight is filled. Cost is on the S net weight.", "फ़र्क = S नेट − खरीद नेट, सिर्फ़ उन एंट्री का जिनमें खरीद नेट भरा है। खरीद कुल S नेट पर है।")}
      </p>
    </>
  );
}
