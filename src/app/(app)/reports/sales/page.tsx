import type { Metadata } from "next";
import { Card, CardHeader, Stat } from "@/components/ui";
import { SalesChart } from "@/components/sales-chart";
import { fmtDate, grams, rs } from "@/lib/format";
import { ReportDates } from "@/components/date-range";
import { FIRST_BILL_DATE, addDays, readRange, startOfMonth, todayIST } from "@/lib/dates";
import { requireOwnerPage } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { dailySales, salesSummary } from "@/server/reports";
import { CsvLink, ReportsHeader } from "../shared";

export const metadata: Metadata = { title: "Sales report" };

export default async function SalesReport({ searchParams }: PageProps<"/reports/sales">) {
  const sp = await searchParams;
  const user = await requireOwnerPage();
  const t = makeT(user.lang);
  const today = todayIST();
  // no dates: this month; an empty "to" is today, an empty "from" the first bill date there can be
  const r = readRange(sp);
  const to = r.to && r.to < today ? r.to : today;
  const from = r.from ? (r.from < to ? r.from : to) : r.to ? FIRST_BILL_DATE : startOfMonth(today);
  // a bar per day: a long range shows its last year in the chart (the table has every day)
  const chartFrom = addDays(to, -365) > from ? addDays(to, -365) : from;
  const [s, days] = await Promise.all([salesSummary(from, to), dailySales(from, to)]);
  const qs = `?from=${from}&to=${to}`;

  return (
    <>
      <ReportsHeader
        title={t("Sales report", "बिक्री रिपोर्ट")}
        subtitle={t(`${fmtDate(from)} to ${fmtDate(to)}`, `${fmtDate(from)} से ${fmtDate(to)} तक`)}
        actions={
          user.isOwner ? (
            <>
              <CsvLink kind="bills" label={t("Bills CSV", "बिल CSV")} query={qs} />
              <CsvLink kind="lines" label={t("Items CSV", "आइटम CSV")} query={qs} />
            </>
          ) : undefined
        }
      />
      <ReportDates from={from} to={to} any={false} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={t("Total sales (payable)", "कुल बिक्री (देय)")}
          value={rs(s.bills.payable)}
          sub={t(`${s.bills.count} bills · ${s.lines.pieces} pieces`, `${s.bills.count} बिल · ${s.lines.pieces} पीस`)}
          tone="brand"
        />
        <Stat
          label={t("Money received", "पैसे मिले")}
          value={rs(s.bills.cash + s.bills.upi + s.bills.bank)}
          sub={`${t("Cash", "नकद")} ${rs(s.bills.cash)} · UPI ${rs(s.bills.upi)} · ${t("Bank", "बैंक")} ${rs(s.bills.bank)}`}
        />
        <Stat
          label={t("Balance due / repaid", "बाकी / जमा")}
          value={rs(s.bills.due)}
          sub={`${t("Repaid", "जमा मिला")} ${rs(s.payments.cash + s.payments.upi + s.payments.bank)}`}
          tone={s.bills.due > 0 ? "warn" : undefined}
        />
        {user.isOwner ? (
          <Stat
            label={t("Purchases (stock bought)", "खरीद (स्टॉक लिया)")}
            value={rs(s.purchases.cost)}
            sub={t(`${s.purchases.count} item(s) · ${grams(s.purchases.weight)}`, `${s.purchases.count} आइटम · ${grams(s.purchases.weight)}`)}
          />
        ) : (
          <Stat label={t("Weight sold", "बिका वज़न")} value={grams(s.lines.weight)} />
        )}
      </div>

      <Card className="mt-5 p-4 sm:p-5">
        <div className="mb-3">
          <h3 className="text-[15px] font-semibold">{t("Daily sales (payable)", "रोज़ की बिक्री (देय राशि)")}</h3>
          <p className="text-[12.5px] text-muted">
            {t("Cancelled bills excluded · tap a bar to open that day", "रद्द बिल शामिल नहीं · बार पर टैप करके दिन का हिसाब देखें")}
            {chartFrom !== from && t(" · last 365 days shown here", " · यहाँ पिछले 365 दिन दिख रहे हैं")}
          </p>
        </div>
        {days.length ? (
          <SalesChart days={days.map((d) => ({ date: d.date, payable: d.payable, count: d.count, profit: null }))} from={chartFrom} to={to} />
        ) : (
          <p className="py-10 text-center text-[13.5px] text-muted">{t("No sales in this period.", "इस अवधि में कोई बिक्री नहीं।")}</p>
        )}
      </Card>

      {days.length > 0 && (
        <Card className="mt-5 overflow-hidden">
          <CardHeader title={t("By day", "दिन के हिसाब से")} />
          <div className="mt-3 overflow-x-auto">
            <table className="num w-full min-w-[620px] text-[13.5px]">
              <thead>
                <tr className="border-y border-line bg-surface-2 text-left text-[12px] text-muted">
                  <th className="px-5 py-2 font-medium">{t("Date", "तारीख")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Bills", "बिल")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Payable", "देय")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Cash", "नकद")}</th>
                  <th className="px-3 py-2 text-right font-medium">UPI</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Bank", "बैंक")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Due", "बाकी")}</th>
                  {user.isOwner && <th className="px-5 py-2 text-right font-medium">{t("Purchases", "खरीद")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...days].reverse().map((d) => (
                  <tr key={d.date} className="hover:bg-surface-2">
                    <td className="px-5 py-2">{fmtDate(d.date)}</td>
                    <td className="px-3 py-2 text-right">{d.count}</td>
                    <td className="px-3 py-2 text-right font-semibold">{rs(d.payable)}</td>
                    <td className="px-3 py-2 text-right">{rs(d.cash)}</td>
                    <td className="px-3 py-2 text-right">{rs(d.upi)}</td>
                    <td className="px-3 py-2 text-right">{rs(d.bank)}</td>
                    <td className="px-3 py-2 text-right">{d.due ? rs(d.due) : "—"}</td>
                    {user.isOwner && <td className="px-5 py-2 text-right">{d.purchases ? rs(d.purchases) : "—"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
