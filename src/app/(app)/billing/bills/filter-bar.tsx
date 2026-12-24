"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";
import { DateRangeFilter, SupplierSelect } from "@/components/date-range";
import { useT } from "@/components/lang";
import { Input } from "@/components/ui";
import { billsHref, type BillFilters } from "./bill-filters";

const NONE: BillFilters = { q: "", from: "", to: "", supplier: "" };

export function BillsFilterBar({ filters, suppliers }: { filters: BillFilters; suppliers: string[] }) {
  const router = useRouter();
  const t = useT();
  const [text, setText] = useState(filters.q);
  const [pending, start] = useTransition();
  const first = useRef(true);

  function go(next: Partial<BillFilters>) {
    start(() => router.replace(billsHref({ ...filters, q: text, ...next }), { scroll: false }));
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

  return (
    <div className="mb-4 rounded-2xl border border-line bg-surface p-3 sm:p-4">
      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_220px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("Bill no., name or mobile", "बिल नं., नाम या मोबाइल")}
            className="h-11 pr-10 pl-10"
            type="search"
          />
          {pending && <LoaderCircle className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" />}
        </div>
        <SupplierSelect value={filters.supplier} suppliers={suppliers} onChange={(supplier) => go({ supplier })} />
      </div>
      <div className="mt-3 border-t border-line pt-3">
        <DateRangeFilter from={filters.from} to={filters.to} onChange={go} />
      </div>
      {(filters.q || filters.from || filters.to || filters.supplier) && (
        <div className="mt-3 flex justify-end border-t border-line pt-2.5">
          <button
            type="button"
            onClick={() => {
              setText("");
              go(NONE);
            }}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium text-brand hover:bg-brand-50"
          >
            <X className="size-3.5" /> {t("Clear filters", "फ़िल्टर हटाएँ")}
          </button>
        </div>
      )}
    </div>
  );
}
