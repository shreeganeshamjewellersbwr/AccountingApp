import type { Metadata } from "next";
import Link from "next/link";
import { Card, Stat } from "@/components/ui";
import { grams, rs } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { catLabel } from "@/lib/categories";
import { makeT } from "@/lib/i18n";
import { stockByCategory } from "@/server/reports";
import { basisOf, loadRate, loadSettings } from "@/server/settings";
import { CsvLink, ReportsHeader } from "../shared";

export const metadata: Metadata = { title: "Stock report" };

export default async function StockReport() {
  const user = await requireUser();
  const t = makeT(user.lang);
  const [settings, rate] = await Promise.all([loadSettings(), loadRate()]);
  const rows = await stockByCategory(rate.rateKg, basisOf(settings));
  const tot = rows.reduce(
    (a, r) => ({
      count: a.count + r.count,
      pcs: a.pcs + r.pcs,
      net: a.net + r.net,
      fine: a.fine + r.fine,
      value: a.value + r.value,
      cost: a.cost + r.cost,
      missing: a.missing + r.missingCost,
    }),
    { count: 0, pcs: 0, net: 0, fine: 0, value: 0, cost: 0, missing: 0 },
  );

  return (
    <>
      <ReportsHeader
        title={t("Stock report", "स्टॉक रिपोर्ट")}
        subtitle={t(
          `By category · valued at today’s rate ${rate.rateKg ? rs(rate.rateKg) + "/kg" : "—"}`,
          `श्रेणी के हिसाब से · आज के भाव ${rate.rateKg ? rs(rate.rateKg) + "/kg" : "—"} पर कीमत`,
        )}
        actions={user.isOwner ? <CsvLink kind="stock" label={t("Stock CSV", "स्टॉक CSV")} /> : undefined}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("Items / pieces", "आइटम / पीस")} value={`${tot.count} / ${tot.pcs}`} />
        <Stat label={t("Net weight", "नेट वज़न")} value={grams(tot.net)} />
        <Stat label={t("Fine weight", "फाइन वज़न")} value={grams(tot.fine)} />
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
                <th className="px-5 py-2.5 font-medium">{t("Category", "श्रेणी")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Items", "आइटम")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Pcs", "पीस")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Net (g)", "नेट")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Fine (g)", "फाइन")}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t("Value today", "आज की कीमत")}</th>
                {user.isOwner && <th className="px-5 py-2.5 text-right font-medium">{t("Cost", "खरीद")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.category} className="hover:bg-surface-2">
                  <td className="px-5 py-2.5">
                    <Link href={`/goods?category=${encodeURIComponent(r.category)}`} className="font-medium text-ink hover:text-brand">
                      {catLabel(r.category, user.lang)}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-right">{r.count}</td>
                  <td className="px-3 py-2.5 text-right">{r.pcs}</td>
                  <td className="px-3 py-2.5 text-right">{grams(r.net, false)}</td>
                  <td className="px-3 py-2.5 text-right">{grams(r.fine, false)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{rs(r.value)}</td>
                  {user.isOwner && <td className="px-5 py-2.5 text-right text-ink-2">{rs(r.cost)}</td>}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-muted">
                    {t("Stock is empty.", "स्टॉक खाली है।")}
                  </td>
                </tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-line-strong bg-surface-2 font-semibold">
                  <td className="px-5 py-2.5">{t("Total", "कुल")}</td>
                  <td className="px-3 py-2.5 text-right">{tot.count}</td>
                  <td className="px-3 py-2.5 text-right">{tot.pcs}</td>
                  <td className="px-3 py-2.5 text-right">{grams(tot.net, false)}</td>
                  <td className="px-3 py-2.5 text-right">{grams(tot.fine, false)}</td>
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
