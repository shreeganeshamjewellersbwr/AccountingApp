"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";
import { Chip, Segmented, choiceKeys } from "@/components/client-ui";
import { useLang, useT } from "@/components/lang";
import { Input, Select, cn } from "@/components/ui";
import { addDays, startOfMonth, todayIST } from "@/lib/dates";
import { stockSegments } from "@/lib/segments";
import { stockHref, type StockFilters } from "./stock-filters";

type Range = "any" | "today" | "week" | "month" | "custom";

function rangeOf(from: string, to: string): Range {
  if (!from && !to) return "any";
  const today = todayIST();
  if (to === today && from === today) return "today";
  if (to === today && from === addDays(today, -6)) return "week";
  if (to === today && from === startOfMonth(today)) return "month";
  return "custom";
}

export function GoodsFilterBar({ filters }: { filters: StockFilters }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [text, setText] = useState(filters.q);
  const [range, setRange] = useState<Range>(rangeOf(filters.from, filters.to));
  const [pending, start] = useTransition();
  const first = useRef(true);

  function go(next: Partial<StockFilters>) {
    const f = { ...filters, q: text, ...next };
    start(() => router.replace(stockHref(f), { scroll: false }));
  }

  function pickRange(r: Range) {
    setRange(r);
    const today = todayIST();
    if (r === "any") go({ from: "", to: "" });
    if (r === "today") go({ from: today, to: today });
    if (r === "week") go({ from: addDays(today, -6), to: today });
    if (r === "month") go({ from: startOfMonth(today), to: today });
    // custom: wait for the dates
  }

  // debounce typing
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => go({ q: text }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const filtered = !!(filters.q || filters.type || filters.category || filters.from || filters.to || filters.status !== "stock");

  return (
    <div className="mb-4 rounded-2xl border border-line bg-surface p-3 sm:p-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("Search by tag, item, design or supplier", "टैग, आइटम, डिज़ाइन या सप्लायर से खोजें")}
            className="h-11 pr-10 pl-10"
            type="search"
          />
          {pending ? (
            <LoaderCircle className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" />
          ) : (
            text && (
              <button
                type="button"
                aria-label={t("Clear", "साफ़ करें")}
                onClick={() => setText("")}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            )
          )}
        </div>
        <div className="flex gap-2">
          <Segmented
            value={filters.view}
            onChange={(v) => go({ view: v })}
            options={[
              { value: "list", label: t("Entries", "एंट्री") },
              { value: "items", label: t("By item", "आइटम अनुसार") },
            ]}
          />
          {filters.view === "list" && (
            <Select
              value={filters.sort}
              onChange={(e) => go({ sort: e.target.value as StockFilters["sort"] })}
              aria-label={t("Sort", "क्रम")}
              className="h-[38px] w-40 text-[13.5px]"
            >
              <option value="new">{t("Newest first", "नए पहले")}</option>
              <option value="old">{t("Oldest first", "पुराने पहले")}</option>
              <option value="heavy">{t("Heaviest first", "भारी पहले")}</option>
              <option value="tag">{t("By tag no.", "टैग नं. से")}</option>
            </Select>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-x-3 gap-y-2 border-t border-line pt-3 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-y-3 lg:items-center lg:gap-x-4">
        <span className="text-[12.5px] font-semibold tracking-wide text-muted uppercase">{t("Segment", "सेगमेंट")}</span>
        <div role="radiogroup" onKeyDown={choiceKeys} className="flex flex-wrap gap-1.5">
          <Chip active={!filters.type} onClick={() => go({ type: "", category: "" })}>
            {t("All", "सभी")}
          </Chip>
          {stockSegments().map((b) => (
            <Chip key={b.id} active={filters.type === b.id} onClick={() => go({ type: b.id, category: "" })}>
              {b[lang] || b.en}
            </Chip>
          ))}
        </div>

        <span className="text-[12.5px] font-semibold tracking-wide text-muted uppercase">{t("Stock", "स्टॉक")}</span>
        <div>
          <Segmented
            value={filters.status}
            onChange={(v) => go({ status: v })}
            options={[
              { value: "all", label: t("All", "सभी") },
              { value: "stock", label: t("Available", "उपलब्ध") },
              { value: "sold", label: t("Not available", "उपलब्ध नहीं") },
            ]}
          />
        </div>

        <span className="text-[12.5px] font-semibold tracking-wide text-muted uppercase">{t("Added", "जोड़ा गया")}</span>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            className="max-w-full overflow-x-auto"
            value={range}
            onChange={pickRange}
            options={[
              { value: "any", label: t("Any time", "कभी भी") },
              { value: "today", label: t("Today", "आज") },
              { value: "week", label: t("7 days", "7 दिन") },
              { value: "month", label: t("Month", "महीना") },
              { value: "custom", label: t("Dates…", "तारीख…") },
            ]}
          />
          {range === "custom" && (
            <div className="flex w-full min-w-0 items-center gap-1.5 text-[13.5px] text-ink-2 sm:w-96">
              <Input
                type="date"
                aria-label={t("From", "से")}
                value={filters.from}
                max={filters.to || undefined}
                onChange={(e) => go({ from: e.target.value })}
                className="h-[38px] min-w-0 flex-1 text-[13.5px] max-sm:px-2"
              />
              {t("to", "से")}
              <Input
                type="date"
                aria-label={t("To", "तक")}
                value={filters.to}
                min={filters.from || undefined}
                onChange={(e) => go({ to: e.target.value })}
                className="h-[38px] min-w-0 flex-1 text-[13.5px] max-sm:px-2"
              />
              {lang === "hi" && "तक"}
            </div>
          )}
        </div>
      </div>

      {filtered && (
        <div className="mt-3 flex justify-end border-t border-line pt-2.5">
          <button
            type="button"
            onClick={() => {
              setText("");
              setRange("any");
              go({ q: "", status: "stock", type: "", category: "", from: "", to: "" });
            }}
            className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium text-brand hover:bg-brand-50")}
          >
            <X className="size-3.5" /> {t("Clear filters", "फ़िल्टर हटाएँ")}
          </button>
        </div>
      )}
    </div>
  );
}
