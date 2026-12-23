import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  ChartColumn,
  CircleExclamationPoint,
  PackagePlus,
  ReceiptText,
  Files,
  Gem,
  Settings,
  Wallet,
} from "lucide-react";
import { Badge, Card, Skeleton, cn } from "@/components/ui";
import { fmtDate, fmtTime, rs } from "@/lib/format";
import { todayIST } from "@/lib/dates";
import { makeT, type T } from "@/lib/i18n";
import { requireUser } from "@/server/auth";
import { listBills } from "@/server/bills";
import { homeCounts } from "@/server/home";
import { salesSummary } from "@/server/reports";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-10 w-72" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-36" />
        ))}
      </div>
    </div>
  );
}

function greeting(t: T, hourIST: number) {
  if (hourIST < 12) return t("Good morning", "सुप्रभात");
  if (hourIST < 17) return t("Good afternoon", "नमस्ते");
  return t("Good evening", "शुभ संध्या");
}

async function Home() {
  const user = await requireUser();
  const t = makeT(user.lang);
  const today = todayIST();
  const [s, recent, c] = await Promise.all([
    salesSummary(today, today),
    listBills({ limit: 5 }),
    homeCounts(),
  ]);
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now));
  const dateLong = new Intl.DateTimeFormat(user.lang === "hi" ? "hi-IN" : "en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  }).format(now);
  const tiles = [
    {
      href: "/billing",
      icon: ReceiptText,
      title: t("Make a bill", "बिल बनाएँ"),
      text: t("Customer, products, payment", "ग्राहक, प्रोडक्ट, भुगतान"),
      primary: true,
    },
    {
      href: "/billing/bills",
      icon: Files,
      title: t("All bills", "सभी बिल"),
      text: t("Find and open old bills", "पुराने बिल खोजें और देखें"),
    },
    {
      href: "/goods/new",
      icon: PackagePlus,
      title: t("Add stock", "स्टॉक जोड़ें"),
      text: t("Record what you bought", "जो खरीदा वह लिखें"),
    },
    // staff do not see reports
    user.isOwner
      ? {
          href: "/reports",
          icon: ChartColumn,
          title: t("Reports", "रिपोर्ट"),
          text: t("Sale and purchase, day by day", "बिक्री और खरीद, रोज़ का हिसाब"),
        }
      : {
          href: "/goods",
          icon: Gem,
          title: t("Stock", "स्टॉक"),
          text: t("What is in the shop", "दुकान में क्या है"),
        },
    ...(user.isOwner
      ? [
          {
            href: "/expenses",
            icon: Wallet,
            title: t("Daily expenses", "रोज़ का खर्च"),
            text: t("Chai, auto, juice…", "चाय, ऑटो, जूस…"),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-[28px] leading-tight font-semibold sm:text-[34px]">
            {greeting(t, hour)}, {user.name}
          </h1>
          <p className="mt-1 text-[15.5px] text-ink-2">{dateLong}</p>
        </div>
        <Link href="/settings" className="inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-[15px] font-medium sm:hidden">
          <Settings className="size-[18px]" strokeWidth={1.8} /> {t("Settings", "सेटिंग")}
        </Link>
      </div>

      {/* what to do */}
      <section>
        <h2 className="mb-3 font-display text-[21px] font-semibold">{t("What would you like to do?", "क्या करना है?")}</h2>
        <div className={cn("grid grid-cols-2 gap-3", user.isOwner ? "lg:grid-cols-5" : "lg:grid-cols-4")}>
          {tiles.map(({ href, icon: Icon, title, text, primary }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "group relative flex min-h-36 flex-col max-lg:last:odd:col-span-2 rounded-[var(--radius-card)] border p-4 transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] sm:p-5",
                primary ? "border-brand bg-brand text-white" : "border-line bg-surface shadow-[var(--shadow-soft)]",
              )}
            >
              <span
                className={cn(
                  "flex size-12 items-center justify-center rounded-2xl",
                  primary ? "bg-white/15 text-white" : "bg-gold-50 text-gold ring-1 ring-gold/20",
                )}
              >
                <Icon className="size-6" strokeWidth={1.8} />
              </span>
              <span className="mt-3 flex items-center gap-1 text-[17.5px] font-semibold">
                {title}
                <ArrowRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
              <span className={cn("mt-1 text-[14px] leading-snug", primary ? "text-white/80" : "text-muted")}>{text}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* today so far (a report: owner only) */}
      {user.isOwner && (
      <section>
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="font-display text-[21px] font-semibold">{t("Today so far", "आज अब तक")}</h2>
          <Link href="/reports" className="inline-flex items-center gap-1 text-[15px] font-medium text-brand">
            {t("Full report", "पूरी रिपोर्ट")} <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TodayStat icon={ReceiptText} label={t("Sales", "बिक्री")} value={rs(s.bills.payable)} sub={t(`${s.bills.count} bill(s)`, `${s.bills.count} बिल`)} />
          <TodayStat
            icon={Wallet}
            label={t("Money received", "पैसे मिले")}
            value={rs(s.bills.cash + s.payments.cash + s.bills.upi + s.payments.upi + s.bills.bank + s.payments.bank)}
            sub={`${t("Cash", "नकद")} ${rs(s.bills.cash + s.payments.cash)} · UPI ${rs(s.bills.upi + s.payments.upi)} · ${t("Bank", "बैंक")} ${rs(s.bills.bank + s.payments.bank)}`}
          />
          {user.isOwner ? (
            <TodayStat
              icon={PackagePlus}
              label={t("Purchases", "खरीद")}
              value={rs(s.purchases.cost)}
              sub={t(`${s.purchases.count} item(s) added to stock`, `${s.purchases.count} आइटम स्टॉक में जोड़े`)}
            />
          ) : (
            <TodayStat icon={CircleExclamationPoint} label={t("Balance due today", "आज का बाकी")} value={rs(s.bills.due)} warn={s.bills.due > 0} />
          )}
          <Link href="/reports/credit" className="block">
            <TodayStat
              icon={ChartColumn}
              label={t("Total balance to collect", "कुल बाकी वसूलना")}
              value={rs(c.creditTotal)}
              sub={t(`${c.creditPeople} customer(s) · tap to see`, `${c.creditPeople} ग्राहक · देखने के लिए टैप करें`)}
              warn={c.creditTotal > 0}
            />
          </Link>
        </div>
      </section>
      )}

      {/* recent bills */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="font-display text-[19px] font-semibold">{t("Recent bills", "हाल के बिल")}</h2>
          <Link href="/billing/bills" className="inline-flex items-center gap-1 text-[15px] font-medium text-brand">
            {t("All bills", "सभी बिल")} <ArrowRight className="size-4" />
          </Link>
        </div>
        {recent.rows.length === 0 ? (
          <p className="px-5 py-8 text-center text-[15px] text-muted">{t("No bills yet.", "अभी कोई बिल नहीं।")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {recent.rows.map((b) => (
              <li key={b.id}>
                <Link href={`/billing/bills/${b.id}`} className={cn("flex items-center gap-3 px-5 py-3.5 hover:bg-surface-2", b.cancelled && "opacity-55")}>
                  <span className="num w-12 text-[15px] font-semibold text-ink-2">#{b.billNo}</span>
                  <span className={cn("min-w-0 flex-1 truncate text-[15.5px]", b.cancelled && "line-through")}>
                    {b.customerName || b.mobile || t("Customer", "ग्राहक")}
                    <span className="num ml-2 text-[13px] text-muted">
                      {b.billDate === today ? fmtTime(b.createdAt) : fmtDate(b.billDate)}
                    </span>
                  </span>
                  {b.cancelled && <Badge tone="danger">{t("Cancelled", "रद्द")}</Badge>}
                  {!b.cancelled && b.due > 0 && (
                    <Badge tone="warn">
                      {t("Due", "बाकी")} {rs(b.due)}
                    </Badge>
                  )}
                  <span className={cn("num text-[16px] font-semibold", b.cancelled && "line-through")}>{rs(b.payable)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function TodayStat({
  icon: Icon,
  label,
  value,
  sub,
  warn,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: string;
  sub?: string;
  warn?: boolean;
}) {
  return (
    <div className="h-full rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
      <div className="flex items-center gap-2 text-[14.5px] text-ink-2">
        <Icon className="size-[18px] text-muted" strokeWidth={1.8} />
        {label}
      </div>
      <div className={cn("num mt-2 text-[26px] leading-tight font-semibold", warn ? "text-warn" : "text-ink")}>{value}</div>
      {sub && <div className="num mt-1 text-[13.5px] text-muted">{sub}</div>}
    </div>
  );
}
