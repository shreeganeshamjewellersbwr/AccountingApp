"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";
import { Segmented } from "@/components/client-ui";
import { useLang, useT } from "@/components/lang";
import { Input, Select } from "@/components/ui";
import { stockSegments } from "@/lib/segments";

export function GoodsFilterBar({
  q,
  status,
  category,
  type,
}: {
  q: string;
  status: "stock" | "sold" | "all";
  /** item name, set by clicking a row of the stock table */
  category: string;
  type: string;
}) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [text, setText] = useState(q);
  const [pending, start] = useTransition();
  const first = useRef(true);

  function go(next: { q?: string; status?: string; category?: string; type?: string }) {
    const sp = new URLSearchParams();
    const nq = next.q ?? text;
    const ns = next.status ?? status;
    const nc = next.category ?? category;
    const nt = next.type ?? type;
    if (nq.trim()) sp.set("q", nq.trim());
    if (ns !== "stock") sp.set("status", ns);
    if (nt) sp.set("type", nt);
    if (nc) sp.set("category", nc);
    const qs = sp.toString();
    start(() => router.replace(qs ? `/goods?${qs}` : "/goods", { scroll: false }));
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
    <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("Search by tag, name or supplier", "टैग, नाम या सप्लायर से खोजें")}
          className="pr-10 pl-10"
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
          value={status}
          onChange={(v) => go({ status: v })}
          options={[
            { value: "stock", label: t("In stock", "स्टॉक में") },
            { value: "sold", label: t("Sold", "बिका") },
            { value: "all", label: t("All", "सभी") },
          ]}
        />
        <Select value={type} onChange={(e) => go({ type: e.target.value, category: "" })} className="h-[38px] w-32 text-[13.5px]">
          <option value="">{t("All types", "सभी प्रकार")}</option>
          {stockSegments().map((b) => (
            <option key={b.id} value={b.id}>
              {b[lang] || b.en}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
