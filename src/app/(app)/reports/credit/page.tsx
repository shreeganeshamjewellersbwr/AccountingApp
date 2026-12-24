import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, HandCoins } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, Row, Stat, cn } from "@/components/ui";
import { fmtDate, rs } from "@/lib/format";
import { ReportDates } from "@/components/date-range";
import { readRange, todayIST } from "@/lib/dates";
import { requireOwnerPage } from "@/server/auth";
import { makeT } from "@/lib/i18n";
import { creditLedger, customerStatement } from "@/server/reports";
import { CsvLink, ReportsHeader } from "../shared";
import { DeletePaymentButton, PaymentButton } from "./payment-dialog";

export const metadata: Metadata = { title: "Credit" };

export default async function CreditPage({ searchParams }: PageProps<"/reports/credit">) {
  const sp = await searchParams;
  const user = await requireOwnerPage();
  const t = makeT(user.lang);
  const showAll = sp.all === "1";
  const selectedKey = typeof sp.c === "string" ? sp.c : "";
  const today = todayIST();
  const { from, to } = readRange(sp);
  const dated = !!(from || to);
  const href = (x: Record<string, string>) => `/reports/credit?${new URLSearchParams({ ...(from && { from }), ...(to && { to }), ...x })}`;

  const ledger = await creditLedger(from, to);
  // with dates: only customers who took or repaid credit on them (their balance is still the full one)
  const inDates = dated ? ledger.filter((r) => r.given > 0 || r.repaid > 0) : ledger;
  const open = inDates.filter((r) => r.balance > 0);
  const list = showAll ? inDates : open;
  const total = open.reduce((s, r) => s + r.balance, 0);
  const selected = selectedKey ? ledger.find((r) => r.key === selectedKey) : undefined;
  const statement = selected ? await customerStatement(selected.key) : null;

  return (
    <>
      <ReportsHeader
        title={t("Credit ledger", "उधार खाता")}
        subtitle={t("Customer credit = unpaid bill balances − payments", "ग्राहक का उधार = बिलों का बाकी − जमा")}
        actions={
          <>
            {user.isOwner && <CsvLink kind="payments" label={t("Payments CSV", "जमा CSV")} query={href({}).slice("/reports/credit".length)} />}
            <PaymentButton today={today} />
          </>
        }
      />

      <ReportDates from={from} to={to} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("Total credit due", "कुल उधार बाकी")} value={rs(total)} tone={total > 0 ? "warn" : undefined} />
        <Stat label={t("Customers with credit", "उधार वाले ग्राहक")} value={open.length} />
        {dated && <Stat label={t("Credit given on these dates", "इन तारीखों का उधार")} value={rs(inDates.reduce((s, r) => s + r.given, 0))} />}
        {dated && <Stat label={t("Repaid on these dates", "इन तारीखों में जमा")} value={rs(inDates.reduce((s, r) => s + r.repaid, 0))} />}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <span className="text-[14px] font-semibold">{t("Customers", "ग्राहक")}</span>
            <Link href={href(showAll ? {} : { all: "1" })} className="text-[12.5px] text-brand">
              {showAll ? t("Only with balance", "सिर्फ़ बाकी वाले") : t("Show all", "सभी देखें")}
            </Link>
          </div>
          {list.length === 0 ? (
            <EmptyState
              icon={<HandCoins />}
              title={t("No credit due", "कोई उधार बाकी नहीं")}
              text={t("Bills with credit will show here.", "उधार वाले बिल यहाँ दिखेंगे।")}
            />
          ) : (
            <ul className="divide-y divide-line">
              {list.map((r) => {
                return (
                  <li key={r.key}>
                    <Link
                      href={href({ c: r.key, ...(showAll ? { all: "1" } : {}) })}
                      scroll={false}
                      className={cn("flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-2", r.key === selectedKey && "bg-brand-50/60")}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-50 font-display text-[15px] font-semibold text-gold ring-1 ring-gold/20">
                        {(r.name || "?").slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-medium">{r.name || "—"}</div>
                        <div className="num text-[12.5px] text-muted">
                          {r.mobile || t("no mobile", "बिना मोबाइल")} · {t(`${r.bills} bills`, `${r.bills} बिल`)} · {t("last", "अंतिम")} {fmtDate(r.lastDate)}
                        </div>
                        {dated && (
                          <div className="num text-[12.5px] text-ink-2">
                            {t("On these dates", "इन तारीखों में")}: {t("credit", "उधार")} {rs(r.given)} · {t("repaid", "जमा")} {rs(r.repaid)}
                          </div>
                        )}
                      </div>
                      <span className={cn("num text-[16px] font-semibold", r.balance > 0 ? "text-warn" : "text-success")}>{rs(r.balance)}</span>
                      <ChevronRight className="size-4 text-line-strong" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="lg:sticky lg:top-24">
          {selected && statement ? (
            <Card className="overflow-hidden animate-fade-up">
              <CardHeader title={selected.name || selected.mobile} subtitle={selected.mobile || t("no mobile", "बिना मोबाइल")} />
              <div className="px-5 pt-2 pb-3">
                <Row label={t("Credit on bills", "बिलों का उधार")} value={rs(selected.billed)} />
                <Row label={t("Paid back", "जमा मिला")} value={`−${rs(selected.paid)}`} />
                <div className="mt-1 flex items-baseline justify-between rounded-xl bg-warn-50 px-3 py-2">
                  <span className="text-[14px] font-medium text-warn">{t("Balance", "बाकी")}</span>
                  <span className="num text-[20px] font-semibold text-warn">{rs(selected.balance)}</span>
                </div>
                <div className="mt-3">
                  <PaymentButton customer={selected} today={today} size="sm" />
                </div>
              </div>
              <div className="border-t border-line px-5 py-3">
                <div className="mb-1.5 text-[12.5px] font-medium text-muted">{t("Bills with credit", "उधार वाले बिल")}</div>
                {statement.bills.filter((b) => b.due > 0).length === 0 && <p className="text-[13px] text-muted">—</p>}
                <ul className="space-y-1">
                  {statement.bills
                    .filter((b) => b.due > 0)
                    .map((b) => (
                      <li key={b.id} className="num flex items-center justify-between text-[13.5px]">
                        <Link href={`/billing/bills/${b.id}`} className="text-ink-2 hover:text-brand">
                          {t("Bill", "बिल")} #{b.billNo} · {fmtDate(b.date)}
                        </Link>
                        <span className="font-medium">{rs(b.due)}</span>
                      </li>
                    ))}
                </ul>
              </div>
              <div className="border-t border-line px-5 py-3">
                <div className="mb-1.5 text-[12.5px] font-medium text-muted">{t("Payments", "जमा")}</div>
                {statement.payments.length === 0 && <p className="text-[13px] text-muted">{t("No payments yet", "अभी कोई जमा नहीं")}</p>}
                <ul className="space-y-1">
                  {statement.payments.map((p) => (
                    <li key={p.id} className="num flex items-center justify-between gap-2 text-[13.5px]">
                      <span className="text-ink-2">
                        {fmtDate(p.payDate)} <Badge tone={p.mode === "upi" ? "silver" : "neutral"}>{p.mode === "upi" ? "UPI" : t("Cash", "नकद")}</Badge>
                        {p.note && <span className="ml-1 text-[12px] text-muted">{p.note}</span>}
                      </span>
                      <span className="flex items-center gap-1 font-medium text-success">
                        {rs(p.amount)}
                        {user.isOwner && <DeletePaymentButton id={p.id} />}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          ) : (
            <Card className="px-5 py-10 text-center text-[13.5px] text-muted">
              {t("Tap a customer to see their full account", "किसी ग्राहक पर टैप करके उसका पूरा हिसाब देखें")}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
