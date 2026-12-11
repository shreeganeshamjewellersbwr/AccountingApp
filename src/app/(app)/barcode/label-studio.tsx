"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Printer, Search } from "lucide-react";
import { toast } from "sonner";
import { Chip, Segmented } from "@/components/client-ui";
import { Label, TEMPLATES, type CodeType, type LabelItem, type LabelTemplate } from "@/components/labels";
import { useLang, useT } from "@/components/lang";
import { Badge, Button, Card, EmptyState, Input, cn } from "@/components/ui";
import { catLabel } from "@/lib/categories";
import type { Lang } from "@/lib/i18n";
import { grams, pct } from "@/lib/format";

export type StudioItem = LabelItem & { labelPrintedAt: string | null };

export function LabelStudio({
  items,
  preselect,
  shopName,
  printLang,
  defaultTemplate,
}: {
  items: StudioItem[];
  preselect: number[];
  shopName: string;
  printLang: Lang;
  defaultTemplate: LabelTemplate;
}) {
  const router = useRouter();
  const tr = useT();
  const lang = useLang();
  const [view, setView] = useState<"pending" | "all">(preselect.length ? "all" : "pending");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<number>>(() => new Set(preselect));
  const [template, setTemplate] = useState<LabelTemplate>(defaultTemplate);
  const [code, setCode] = useState<CodeType>("barcode");
  const [showPrice, setShowPrice] = useState(false);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter(
      (it) =>
        (view === "all" || !it.labelPrintedAt || selected.has(it.id)) &&
        (!term ||
          it.tag.toLowerCase().includes(term) ||
          it.category.toLowerCase().includes(term) ||
          catLabel(it.category, "hi").includes(term) ||
          it.name.toLowerCase().includes(term)),
    );
  }, [items, view, q, selected]);

  const chosen = items.filter((it) => selected.has(it.id));
  const pendingCount = items.filter((it) => !it.labelPrintedAt).length;
  const allVisibleSelected = visible.length > 0 && visible.every((it) => selected.has(it.id));

  function toggle(id: number) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function print() {
    if (!chosen.length) return void toast.error(tr("Select items first.", "पहले आइटम चुनें।"));
    const sp = new URLSearchParams({
      ids: chosen.map((c) => c.id).join(","),
      tpl: template,
      code,
      price: showPrice ? "1" : "0",
    });
    router.push(`/print/labels?${sp}`);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
      {/* item picker */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "pending", label: `${tr("No label", "बिना लेबल")} (${pendingCount})` },
              { value: "all", label: `${tr("All stock", "सभी स्टॉक")} (${items.length})` },
            ]}
          />
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Tag or name", "टैग या नाम")} className="h-10 pl-10" />
          </div>
        </div>
        {visible.length === 0 ? (
          <EmptyState
            icon={<CheckCheck />}
            title={view === "pending" ? tr("Every item has a printed label", "सभी आइटम के लेबल छप चुके हैं") : tr("No items found", "कोई आइटम नहीं मिला")}
            text={view === "pending" ? tr("To reprint, choose “All stock”.", "दोबारा छापने के लिए “सभी स्टॉक” चुनें।") : undefined}
          />
        ) : (
          <>
            <label className="flex cursor-pointer items-center gap-3 border-b border-line bg-surface-2 px-4 py-2.5 text-[13px] text-ink-2">
              <input
                type="checkbox"
                className="size-4 accent-[var(--color-brand)]"
                checked={allVisibleSelected}
                onChange={() =>
                  setSelected((s) => {
                    const n = new Set(s);
                    if (allVisibleSelected) visible.forEach((v) => n.delete(v.id));
                    else visible.forEach((v) => n.add(v.id));
                    return n;
                  })
                }
              />
              {tr("Select all shown", "सभी दिख रहे चुनें")} ({visible.length})
            </label>
            <ul className="max-h-[560px] divide-y divide-line overflow-y-auto">
              {visible.map((it) => (
                <li key={it.id}>
                  <label className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2", selected.has(it.id) && "bg-brand-50/50")}>
                    <input type="checkbox" className="size-4 accent-[var(--color-brand)]" checked={selected.has(it.id)} onChange={() => toggle(it.id)} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14.5px] font-medium">
                        {catLabel(it.category, lang)}
                        {it.name && <span className="text-ink-2"> · {it.name}</span>}
                      </div>
                      <div className="num text-[12.5px] text-muted">
                        {it.tag} · {grams(it.netWt)} · {pct(it.purity)}
                      </div>
                    </div>
                    {it.labelPrintedAt ? <Badge tone="silver">{tr("Printed", "छपा")}</Badge> : <Badge tone="warn">{tr("New", "नया")}</Badge>}
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      {/* template + preview */}
      <div className="space-y-4 lg:sticky lg:top-24">
        <Card className="p-4">
          <div className="mb-2 text-[13px] font-medium text-ink-2">{tr("Label size", "लेबल का साइज़")}</div>
          <div className="grid gap-2">
            {(Object.keys(TEMPLATES) as LabelTemplate[]).map((k) => {
              const t = TEMPLATES[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTemplate(k)}
                  className={cn(
                    "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all",
                    template === k ? "border-brand bg-brand-50 ring-2 ring-brand/15" : "border-line hover:border-line-strong",
                  )}
                >
                  <span>
                    <span className="block text-[14px] font-medium">{t.name[lang]}</span>
                    <span className="text-[12px] text-muted">{t.hint[lang]}</span>
                  </span>
                  <span className="num text-[12.5px] text-ink-2">{t.size[lang]}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Segmented
              size="sm"
              value={code}
              onChange={setCode}
              options={[
                { value: "barcode", label: tr("Barcode (lines)", "बारकोड (लाइनें)") },
                { value: "qr", label: tr("QR code (square)", "QR कोड (चौकोर)") },
              ]}
            />
            <Chip active={showPrice} onClick={() => setShowPrice((v) => !v)} className="py-1 text-[12.5px]">
              {tr("Print fixed price", "फिक्स कीमत छापें")}
            </Chip>
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink-2">{tr("Preview (actual size)", "झलक (असली साइज़)")}</span>
            <span className="text-[12px] text-muted">
              {chosen.length} {tr(chosen.length === 1 ? "label" : "labels", "लेबल")}
            </span>
          </div>
          <div className="flex min-h-28 flex-col items-center justify-center gap-2 overflow-x-auto rounded-xl bg-[repeating-linear-gradient(45deg,#efebe4_0_8px,#f4f1eb_8px_16px)] p-4">
            {chosen.length ? (
              chosen.slice(0, 3).map((it) => (
                <div key={it.id} className="shadow-[0_4px_14px_-6px_rgb(0_0_0/0.35)] ring-1 ring-black/10">
                  <Label item={it} template={template} code={code} shopName={shopName} showPrice={showPrice} lang={printLang} />
                </div>
              ))
            ) : (
              <span className="text-[13px] text-muted">{tr("Pick items from the list", "बाईं ओर से आइटम चुनें")}</span>
            )}
            {chosen.length > 3 && (
              <span className="text-[12px] text-muted">
                + {chosen.length - 3} {tr("more", "और")}
              </span>
            )}
          </div>
          <Button size="lg" className="mt-3 w-full" onClick={print} disabled={!chosen.length}>
            <Printer /> {chosen.length ? tr(`Print ${chosen.length} label${chosen.length === 1 ? "" : "s"}`, `${chosen.length} लेबल प्रिंट करें`) : tr("Print labels", "लेबल प्रिंट करें")}
          </Button>
        </Card>
      </div>
    </div>
  );
}
