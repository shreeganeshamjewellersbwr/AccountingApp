import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardHeader, PageHeader, Stat, cn } from "@/components/ui";
import { addDays, isYmd, todayIST } from "@/lib/dates";
import { expenseLabel, rupees } from "@/lib/expenses";
import { fmtDate, fmtTime } from "@/lib/format";
import { makeT } from "@/lib/i18n";
import { requireOwnerPage } from "@/server/auth";
import { dayExpenses, monthExpenses, ownExpenseKinds } from "@/server/expenses";
import { DayPicker, DeleteExpenseButton, ExpenseForm } from "./expense-form";

export const metadata: Metadata = { title: "Daily expenses" };

const dayHref = (day: string, today: string) => (day >= today ? "/expenses" : `/expenses?day=${day}`);

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const sp = await searchParams;
  const user = await requireOwnerPage();
  const t = makeT(user.lang);
  const lang = user.lang;
  const today = todayIST();
  const day = isYmd(sp.day) && sp.day < today ? sp.day : today;
  const isToday = day === today;
  const [rows, month, own] = await Promise.all([dayExpenses(day), monthExpenses(day.slice(0, 7)), ownExpenseKinds()]);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const cash = rows.reduce((s, r) => s + (r.mode === "cash" ? r.amount : 0), 0);
  const monthName = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(
    new Date(day + "T12:00:00+05:30"),
  );
  const arrow = "flex size-11 items-center justify-center rounded-xl border border-line-strong bg-surface text-ink-2 hover:text-ink";

  return (
    <>
      <PageHeader
        title={t("Daily expenses", "रोज़ का खर्च")}
        subtitle={t("Chai, auto, juice and other small spending. Only the owner sees this.", "चाय, ऑटो, जूस और छोटे खर्च। यह सिर्फ़ मालिक को दिखता है।")}
        actions={
          <div className="flex items-center gap-2">
            <Link href={dayHref(addDays(day, -1), today)} aria-label={t("Day before", "पिछला दिन")} className={arrow}>
              <ChevronLeft className="size-5" />
            </Link>
            <DayPicker day={day} today={today} />
            {!isToday && (
              <Link href={dayHref(addDays(day, 1), today)} aria-label={t("Next day", "अगला दिन")} className={arrow}>
                <ChevronRight className="size-5" />
              </Link>
            )}
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3">
        <Stat
          label={isToday ? t("Spent today", "आज का खर्च") : t(`Spent on ${fmtDate(day)}`, `${fmtDate(day)} का खर्च`)}
          value={rupees(total)}
          sub={total > 0 ? `${t("Cash", "नकद")} ${rupees(cash)} · UPI ${rupees(total - cash)}` : undefined}
          tone="brand"
        />
        <Stat label={monthName} value={rupees(month.total)} sub={t(`${month.byDay.length} day(s) with expenses`, `${month.byDay.length} दिन खर्च हुआ`)} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card className="p-4 sm:p-5">
            {/* a fresh form for each day */}
            <ExpenseForm key={day} day={day} own={own} />
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title={isToday ? t("Today", "आज") : fmtDate(day)} />
            {rows.length === 0 ? (
              <p className="px-5 py-8 text-center text-[14.5px] text-muted">{t("No expenses on this day.", "इस दिन कोई खर्च नहीं।")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line border-t border-line">
                {rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2 pr-2 pl-4 sm:pl-5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium">{expenseLabel(r.category, lang)}</div>
                      <div className="truncate text-[13px] text-muted">
                        {r.mode === "upi" ? "UPI" : t("Cash", "नकद")} · {fmtTime(r.createdAt)}
                        {r.note && ` · ${r.note}`}
                      </div>
                    </div>
                    <span className="num text-[15.5px] font-semibold">{rupees(r.amount)}</span>
                    <DeleteExpenseButton id={r.id} label={`${expenseLabel(r.category, lang)} ${rupees(r.amount)}`} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="overflow-hidden">
          <CardHeader title={monthName} subtitle={t("What the money went on", "पैसा कहाँ गया")} />
          {month.byCategory.length === 0 ? (
            <p className="px-5 py-8 text-center text-[14.5px] text-muted">{t("Nothing yet this month.", "इस महीने अभी कुछ नहीं।")}</p>
          ) : (
            <>
              <ul className="space-y-1.5 px-4 py-3 text-[14.5px] sm:px-5">
                {month.byCategory.map((c) => (
                  <li key={c.category} className="flex justify-between gap-3">
                    <span className="truncate">
                      {expenseLabel(c.category, lang)} <span className="num text-[13px] text-muted">× {c.count}</span>
                    </span>
                    <span className="num font-medium">{rupees(c.total)}</span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line px-4 pt-3 text-[13px] font-medium text-muted sm:px-5">{t("Day by day", "दिन के हिसाब से")}</div>
              <ul className="max-h-80 overflow-auto px-2 py-2 text-[14.5px]">
                {month.byDay.map((d) => (
                  <li key={d.day}>
                    <Link
                      href={dayHref(d.day, today)}
                      className={cn("flex justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-surface-2 sm:px-3", d.day === day && "bg-brand-50 text-brand")}
                    >
                      <span>{fmtDate(d.day)}</span>
                      <span className="num font-medium">{rupees(d.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
