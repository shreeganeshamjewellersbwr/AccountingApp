import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { perGram } from "@/lib/calc";
import { fmtDate, rs, rsPlain } from "@/lib/format";
import { requireOwnerPage } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { loadRate } from "@/server/settings";
import { UseRateButton } from "@/components/shell/rate-button";
import { rateHistory } from "@/server/reports";
import { ReportDates } from "@/components/date-range";
import { readRange } from "@/lib/dates";
import { ReportsHeader } from "../shared";

export const metadata: Metadata = { title: "Rate history" };

export default async function RatesPage({ searchParams }: PageProps<"/reports/rates">) {
  const { from, to } = readRange(await searchParams);
  const [user, rows, rate] = await Promise.all([requireOwnerPage(), rateHistory(from || to ? 1000 : 120, from, to), loadRate()]);
  const t = makeT(user.lang);
  return (
    <>
      <ReportsHeader
        title={t("Silver rate for stock", "स्टॉक के लिए चाँदी भाव")}
        subtitle={t(
          "₹ per kg (999). Used only to price items in Stock — bills use the rate typed on the bill.",
          "₹ प्रति किलो (999)। सिर्फ़ स्टॉक के आइटम की कीमत के लिए — बिल में भाव बिल पर ही लिखा जाता है।",
        )}
        actions={
          <UseRateButton rate={rate} isOwner={user.isOwner}>
            {t("Set rate", "भाव डालें")}
          </UseRateButton>
        }
      />
      <ReportDates from={from} to={to} />
      <Card className="overflow-hidden">
        <table className="num w-full text-[13.5px]">
          <thead>
            <tr className="border-b border-line bg-surface-2 text-left text-[12px] text-muted">
              <th className="px-5 py-2.5 font-medium">{t("Date", "तारीख")}</th>
              <th className="px-3 py-2.5 text-right font-medium">₹ / kg</th>
              <th className="px-3 py-2.5 text-right font-medium">₹ / g</th>
              <th className="px-3 py-2.5 text-right font-medium">{t("Change", "बदलाव")}</th>
              <th className="px-5 py-2.5 text-right font-medium max-sm:hidden">{t("By", "किसने")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r, i) => {
              const prev = rows[i + 1];
              const diff = prev ? r.rateKg - prev.rateKg : 0;
              return (
                <tr key={r.rateDate} className="hover:bg-surface-2">
                  <td className="px-5 py-2.5">{fmtDate(r.rateDate)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{rs(r.rateKg)}</td>
                  <td className="px-3 py-2.5 text-right text-ink-2">₹{perGram(r.rateKg)}</td>
                  <td className={`px-3 py-2.5 text-right ${diff > 0 ? "text-success" : diff < 0 ? "text-danger" : "text-muted"}`}>
                    {diff === 0 ? "—" : `${diff > 0 ? "▲" : "▼"} ${rsPlain(Math.abs(diff))}`}
                  </td>
                  <td className="px-5 py-2.5 text-right text-muted max-sm:hidden">{r.createdBy ?? "—"}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-muted">
                  {t("No rates entered yet.", "अभी कोई भाव नहीं डाला गया।")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
