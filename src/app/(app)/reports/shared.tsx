import Link from "next/link";
import { Download } from "lucide-react";
import { SubNav } from "@/components/client-ui";
import { PageHeader, buttonClass, cn } from "@/components/ui";
import { addDays, startOfMonth, todayIST } from "@/lib/dates";
import { getT } from "@/server/i18n";
import { REPORTS_NAV } from "./nav";

export async function ReportsHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  const t = await getT();
  return (
    <>
      <PageHeader eyebrow={t("Reports", "हिसाब")} title={title} subtitle={subtitle} actions={actions} />
      <SubNav items={REPORTS_NAV} />
    </>
  );
}

export function CsvLink({ kind, label, query = "" }: { kind: string; label: string; query?: string }) {
  return (
    <a href={`/api/export/${kind}${query}`} className={buttonClass("outline", "sm")}>
      <Download /> {label}
    </a>
  );
}

/** GET form with date inputs and quick presets */
export async function DateRange({ path, from, to, single }: { path: string; from: string; to?: string; single?: boolean }) {
  const t = await getT();
  const today = todayIST();
  const presets: { label: string; from: string; to?: string }[] = single
    ? [
        { label: t("Today", "आज"), from: today },
        { label: t("Yesterday", "कल"), from: addDays(today, -1) },
      ]
    : [
        { label: t("Today", "आज"), from: today, to: today },
        { label: t("7 days", "7 दिन"), from: addDays(today, -6), to: today },
        { label: t("This month", "इस महीने"), from: startOfMonth(today), to: today },
        {
          label: t("Last month", "पिछला महीना"),
          from: startOfMonth(addDays(startOfMonth(today), -1)),
          to: addDays(startOfMonth(today), -1),
        },
      ];
  return (
    <div className="mb-5 flex flex-wrap items-end gap-2">
      <form action={path} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-[12px] text-muted">
          {single ? t("Date", "तारीख") : t("From", "से")}
          <input
            type="date"
            name="from"
            defaultValue={from}
            max={today}
            className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-[14px] text-ink outline-none focus:border-brand"
          />
        </label>
        {!single && (
          <label className="flex flex-col gap-1 text-[12px] text-muted">
            {t("To", "तक")}
            <input
              type="date"
              name="to"
              defaultValue={to}
              max={today}
              className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-[14px] text-ink outline-none focus:border-brand"
            />
          </label>
        )}
        <button type="submit" className={buttonClass("secondary", "sm", "h-10")}>
          {t("Show", "देखें")}
        </button>
      </form>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => {
          const active = p.from === from && (single || p.to === to);
          const qs = new URLSearchParams({ from: p.from, ...(p.to ? { to: p.to } : {}) });
          return (
            <Link
              key={p.label}
              href={`${path}?${qs}`}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                active ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink-2 hover:border-ink/30",
              )}
            >
              {p.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
