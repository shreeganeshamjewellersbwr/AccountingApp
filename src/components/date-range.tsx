"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Chip, choiceKeys } from "@/components/client-ui";
import { DateInput } from "@/components/date-input";
import { useT } from "@/components/lang";
import { Button, Select } from "@/components/ui";
import { isYmd, quickRanges, todayIST, ymdToDmy } from "@/lib/dates";
import { NO_SUPPLIER } from "@/lib/suppliers";

type Range = { from: string; to: string };

/** quick ranges, and DD/MM/YYYY to DD/MM/YYYY; both days are included, an empty box is an open end */
export function DateRangeFilter({ from, to, any = true, onChange }: Range & { /** offer "All dates" */ any?: boolean; onChange: (r: Range) => void }) {
  const t = useT();
  const today = todayIST();
  const q = quickRanges(today);
  const quick: [string, Range][] = [
    ...(any ? ([[t("All dates", "सभी तारीख"), { from: "", to: "" }]] as [string, Range][]) : []),
    [t("Today", "आज"), q.today],
    [t("Yesterday", "कल"), q.yesterday],
    [t("7 days", "7 दिन"), q.week],
    [t("This month", "इस महीने"), q.month],
    [t("Last month", "पिछला महीना"), q.lastMonth],
  ];
  // on the 1st, "This month" is also "Today": light only the first match
  const active = quick.findIndex(([, r]) => r.from === from && r.to === to);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
      <div role="group" onKeyDown={choiceKeys} className="flex flex-wrap gap-1.5">
        {quick.map(([label, r], i) => (
          <Chip key={label} active={i === active} onClick={() => onChange(r)}>
            {label}
          </Chip>
        ))}
      </div>
      <Dates key={`${from}|${to}`} from={from} to={to} onChange={onChange} />
    </div>
  );
}

function Dates({ from, to, onChange }: Range & { onChange: (r: Range) => void }) {
  const t = useT();
  const today = todayIST();
  const [a, setA] = useState(from);
  const [b, setB] = useState(to);

  function show() {
    for (const v of [a, b]) {
      if (v && !isYmd(v)) return void toast.error(t(`Write the date like ${ymdToDmy(today)}.`, `तारीख ऐसे लिखें: ${ymdToDmy(today)}`));
      if (v > today) return void toast.error(t("The date cannot be after today.", "तारीख आज के बाद की नहीं हो सकती।"));
    }
    // typed the wrong way round: the older day comes first
    onChange(a && b && a > b ? { from: b, to: a } : { from: a, to: b });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        show();
      }}
      className="flex w-full min-w-0 flex-wrap items-center gap-2 text-[13.5px] text-ink-2 sm:w-auto"
    >
      <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
        <DateInput label={t("From date", "इस तारीख से")} value={a} max={today} onChange={setA} />
      </div>
      {t("to", "से")}
      <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
        <DateInput label={t("To date", "इस तारीख तक")} value={b} max={today} onChange={setB} />
      </div>
      <Button type="submit" size="sm" variant="secondary" className="max-sm:w-full">
        {t("Show", "देखें")}
      </Button>
    </form>
  );
}

/** the date filter of a report: the dates go in the page's address, its other choices stay */
export function ReportDates(p: Range & { any?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  return (
    <div className="mb-5 rounded-2xl border border-line bg-surface p-3 sm:p-4">
      <DateRangeFilter
        {...p}
        onChange={({ from, to }) => {
          const next = new URLSearchParams(sp);
          next.delete("from");
          next.delete("to");
          if (from) next.set("from", from);
          if (to) next.set("to", to);
          const qs = next.toString();
          router.push(qs ? `${path}?${qs}` : path, { scroll: false });
        }}
      />
    </div>
  );
}

/** "All suppliers", then each name */
export function SupplierSelect({ value, suppliers, none, onChange }: { value: string; suppliers: string[]; /** offer "No supplier name" */ none?: boolean; onChange: (v: string) => void }) {
  const t = useT();
  const current = suppliers.find((s) => s.toLowerCase() === value.trim().toLowerCase()) ?? value;
  return (
    <Select value={current} onChange={(e) => onChange(e.target.value)} aria-label={t("Supplier", "सप्लायर")} className="h-11 w-full text-[14px]">
      <option value="">{t("All suppliers", "सभी सप्लायर")}</option>
      {current && current !== NO_SUPPLIER && !suppliers.includes(current) && <option value={current}>{current}</option>}
      {suppliers.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
      {none && <option value={NO_SUPPLIER}>{t("No supplier name", "बिना सप्लायर नाम")}</option>}
    </Select>
  );
}
