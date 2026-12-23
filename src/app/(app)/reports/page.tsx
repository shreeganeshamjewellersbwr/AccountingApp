import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardHeader, Stat, Badge, cn } from "@/components/ui";
import { fmtDate, fmtTime, grams, rs } from "@/lib/format";
import { isYmd, todayIST } from "@/lib/dates";
import { listBills } from "@/server/bills";
import { salesSummary } from "@/server/reports";
import { requireOwnerPage } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { billTypeLabel } from "@/lib/billing";
import { DateRange, ReportsHeader } from "./shared";

export const metadata: Metadata = { title: "Today" };

export default async function TodayReport({ searchParams }: PageProps<"/reports">) {
  const [viewer, sp] = await Promise.all([requireOwnerPage(), searchParams]);
  const t = makeT(viewer.lang);
  const today = todayIST();
  const day = isYmd(sp.from) ? sp.from : today;
  const [s, { rows }] = await Promise.all([salesSummary(day, day), listBills({ from: day, to: day, limit: 200 })]);
  const cashIn = s.bills.cash + s.payments.cash;
  const upiIn = s.bills.upi + s.payments.upi;
  const bankIn = s.bills.bank + s.payments.bank;
  const repaid = s.payments.cash + s.payments.upi + s.payments.bank;

  return (
    <>
      <ReportsHeader
        title={day === today ? t("Today’s summary", "आज का हिसाब") : `${t("Summary", "हिसाब")} · ${fmtDate(day)}`}
        subtitle={
          viewer.isOwner
            ? t("Sales, money received, balance due and purchases", "बिक्री, मिले पैसे, बाकी और खरीद")
            : t("Sales, money received and balance due", "बिक्री, मिले पैसे और बाकी")
        }
      />
      <DateRange path="/reports" from={day} single />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={t("Sales", "बिक्री")}
          value={rs(s.bills.payable)}
          sub={t(`${s.bills.count} bill(s) · ${s.lines.pieces} piece(s)`, `${s.bills.count} बिल · ${s.lines.pieces} पीस`)}
          tone="brand"
        />
        <Stat
          label={t("Money received", "पैसे मिले")}
          value={rs(cashIn + upiIn + bankIn)}
          sub={`${t("Cash", "नकद")} ${rs(cashIn)} · UPI ${rs(upiIn)} · ${t("Bank", "बैंक")} ${rs(bankIn)}`}
        />
        <Stat
          label={t("Balance due (credit)", "बाकी (उधार)")}
          value={rs(s.bills.due)}
          sub={repaid ? t(`${rs(repaid)} old credit repaid`, `पुराना उधार ${rs(repaid)} जमा`) : undefined}
          tone={s.bills.due > 0 ? "warn" : undefined}
        />
        {viewer.isOwner ? (
          <Stat
            label={t("Purchases (stock bought)", "खरीद (स्टॉक लिया)")}
            value={rs(s.purchases.cost)}
            sub={t(`${s.purchases.count} item(s) · ${grams(s.purchases.weight)}`, `${s.purchases.count} आइटम · ${grams(s.purchases.weight)}`)}
          />
        ) : (
          <Stat label={t("Weight sold", "बिका वज़न")} value={grams(s.lines.weight)} />
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {viewer.isOwner && <Stat label={t("Weight sold", "बिका वज़न")} value={grams(s.lines.weight)} />}
        <Stat label={t("Discount given", "छूट दी")} value={rs(s.bills.discount)} />
      </div>

      {s.byType.length > 0 && (
        <Card className="mt-5 overflow-hidden">
          <CardHeader title={t("Sales by type", "प्रकार के हिसाब से बिक्री")} />
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {s.byType.map((r) => (
              <li key={r.type} className="flex items-center gap-3 px-5 py-3">
                <span className="flex-1 text-[15px] font-medium">{billTypeLabel(r.type, viewer.lang)}</span>
                <span className="num text-[13.5px] text-muted">
                  {t(`${r.pieces} pc`, `${r.pieces} पीस`)} · {grams(r.weight)}
                </span>
                <span className="num w-28 text-right text-[15px] font-semibold">{rs(r.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-5 overflow-hidden">
        <CardHeader title={t("Bills", "बिल")} subtitle={`${t(`${rows.length} bills`, `${rows.length} बिल`)} · ${fmtDate(day)}`} />
        {rows.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13.5px] text-muted">{t("No bills on this day.", "इस दिन कोई बिल नहीं बना।")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {rows.map((b) => (
              <li key={b.id}>
                <Link href={`/billing/bills/${b.id}`} className={cn("flex items-center gap-3 px-5 py-2.5 hover:bg-surface-2", b.cancelled && "opacity-55")}>
                  <span className="num w-12 text-[14px] font-semibold text-ink-2">#{b.billNo}</span>
                  <span className={cn("min-w-0 flex-1 truncate text-[14px]", b.cancelled && "line-through")}>
                    {b.customerName || b.mobile || t("Customer", "ग्राहक")}
                    <span className="num ml-2 text-[12px] text-muted">{fmtTime(b.createdAt)}</span>
                  </span>
                  {b.cancelled && <Badge tone="danger">{t("Cancelled", "रद्द")}</Badge>}
                  {!b.cancelled && b.due > 0 && (
                    <Badge tone="warn">
                      {t("Due", "बाकी")} {rs(b.due)}
                    </Badge>
                  )}
                  <span className={cn("num text-[14.5px] font-semibold", b.cancelled && "line-through")}>{rs(b.payable)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
