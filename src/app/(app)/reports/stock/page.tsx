import { billTypeLabel } from "@/lib/billing";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Stat } from "@/components/ui";
import { grams, rs } from "@/lib/format";
import { requireOwnerPage } from "@/server/auth";
import { catLabel } from "@/lib/categories";
import { makeT } from "@/lib/i18n";
import { stockByCategory } from "@/server/reports";
import { loadRate } from "@/server/settings";
import { ReportDates } from "@/components/date-range";
import { readRange } from "@/lib/dates";
import { CsvLink, ReportsHeader } from "../shared";

export const metadata: Metadata = { title: "Stock report" };

export default async function StockReport({ searchParams }: PageProps<"/reports/stock">) {
  const { from, to } = readRange(await searchParams);
  const user = await requireOwnerPage();
  const t = makeT(user.lang);
  const rate = await loadRate();
  const rows = await stockByCategory(rate.rateKg, from, to);
  const tot = rows.reduce(
    (a, r) => ({
      count: a.count + r.count,
      pcs: a.pcs + r.pcs,
      net: a.net + r.net,
      value: a.value + r.value,
      cost: a.cost + r.cost,
      missing: a.missing + r.missingCost,
    }),
    { count: 0, pcs: 0, net: 0, value: 0, cost: 0, missing: 0 },
  );

  return (
    <>
      <ReportsHeader
        title={t("Stock report", "स्टॉक रिपोर्ट")}
        subtitle={t(
          `What is left, by segment and item · valued at today’s rate ${rate.rateKg ? rs(rate.rateKg) + "/kg" : "—"}`,
          `जो बचा है, सेगमेंट और आइटम के हिसाब से · आज के भाव ${rate.rateKg ? rs(rate.rateKg) + "/kg" : "—"} पर कीमत`,
        )}
        actions={user.isOwner ? <CsvLink kind="stock" label={t("Stock CSV", "स्टॉक CSV")} query={`?${new URLSearchParams({ ...(from && { from }), ...(to && { to }) })}`} /> : undefined}
      />
      <ReportDates from={from} to={to} />
      {(from || to) && (
        <p className="-mt-2 mb-4 px-1 text-[13px] text-muted">
          {t("Only stock added on these dates, and what is left of it now.", "सिर्फ़ इन तारीखों में जोड़ा गया स्टॉक, और उसमें से अभी जो बचा है।")}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("Items / pieces", "आइटम / पीस")} value={`${tot.count} / ${tot.pcs}`} />
        <Stat label={t("Net weight", "नेट वज़न")} value={grams(tot.net)} />
        <Stat label={t("Segments", "सेगमेंट")} value={String(new Set(rows.map((r) => r.type)).size)} />
        <Stat
          label={t("Value today", "आज की कीमत")}
          value={rs(tot.value)}
          sub={user.isOwner ? `${t("Cost", "खरीद")} ${rs(tot.cost)}${tot.missing ? t(` · ${tot.missing} without cost`, ` · ${tot.missing} बिना खरीद कीमत`) : ""}` : undefined}
          tone="brand"
        />
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="num w-full min-w-[640px] text-[13.5px]">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-left text-[12px] text-muted">
                <th className="px-5 py-2.5 font-medium">{t("Segment", "सेगमेंट")}</th>
                <th className="px-3 py-2.5 font-medium">{t("Item", "आइटम")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Items", "आइटम")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Pcs", "पीस")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Net (g)", "नेट")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Value today", "आज की कीमत")}</th>
                {user.isOwner && <th className="px-5 py-2.5 text-right font-medium">{t("Cost", "खरीद")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={`${r.type}|${r.category}`} className="hover:bg-surface-2">
                  <td className="px-5 py-2.5 font-sans text-ink-2">{billTypeLabel(r.type, user.lang)}</td>
                  <td className="px-3 py-2.5">
                    <Link href={`/goods?${new URLSearchParams({ type: r.type, category: r.category, ...(from && { from }), ...(to && { to }) })}`} className="font-medium text-ink hover:text-brand">
                      {catLabel(r.category, user.lang)}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-right">{r.count}</td>
                  <td className="px-3 py-2.5 text-right">{r.pcs}</td>
                  <td className="px-3 py-2.5 text-right">{grams(r.net, false)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{rs(r.value)}</td>
                  {user.isOwner && <td className="px-5 py-2.5 text-right text-ink-2">{rs(r.cost)}</td>}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-muted">
                    {from || to ? t("No stock found", "कोई स्टॉक नहीं मिला") : t("Stock is empty.", "स्टॉक खाली है।")}
                  </td>
                </tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-line-strong bg-surface-2 font-semibold">
                  <td className="px-5 py-2.5" colSpan={2}>{t("Total", "कुल")}</td>
                  <td className="px-3 py-2.5 text-right">{tot.count}</td>
                  <td className="px-3 py-2.5 text-right">{tot.pcs}</td>
                  <td className="px-3 py-2.5 text-right">{grams(tot.net, false)}</td>
                  <td className="px-3 py-2.5 text-right">{rs(tot.value)}</td>
                  {user.isOwner && <td className="px-5 py-2.5 text-right">{rs(tot.cost)}</td>}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>
    </>
  );
}
