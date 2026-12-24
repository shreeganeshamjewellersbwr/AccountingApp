"use client";

import { purityLabel } from "@/lib/calc";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Lock, Plus, Printer, Search } from "lucide-react";
import { toast } from "sonner";
import { Chip, Segmented, choiceKeys } from "@/components/client-ui";
import { Label, TEMPLATES, type CodeType, type LabelItem, type LabelTemplate } from "@/components/labels";
import { DEFAULT_LABEL_FIELDS, LABEL_FIELDS, parseLabelFields, type LabelField } from "@/lib/label-fields";
import { useLang, useT } from "@/components/lang";
import { Badge, Button, ButtonLink, Card, EmptyState, Input, cn } from "@/components/ui";
import { billTypeLabel } from "@/lib/billing";
import { stockSegments } from "@/lib/segments";
import { productLabel } from "@/lib/products";
import type { Lang } from "@/lib/i18n";
import { grams } from "@/lib/format";

export type StudioItem = LabelItem & { labelPrintedAt: string | null };

export function LabelStudio({
  items,
  preselect,
  shopName,
  priceCode,
  printLang,
  defaultTemplate,
  isOwner,
}: {
  items: StudioItem[];
  preselect: number[];
  shopName: string;
  /** secret price code, owner only */
  priceCode: string;
  printLang: Lang;
  defaultTemplate: LabelTemplate;
  isOwner: boolean;
}) {
  const router = useRouter();
  const tr = useT();
  const lang = useLang();
  const [view, setView] = useState<"pending" | "all">(preselect.length ? "all" : "pending");
  /** "" = all segments */
  const [seg, setSeg] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<number>>(() => new Set(preselect));
  const [template, setTemplate] = useState<LabelTemplate>(defaultTemplate);
  const [code, setCode] = useState<CodeType>("barcode");
  const [fields, setFields] = useState<LabelField[]>(DEFAULT_LABEL_FIELDS);

  // the chosen fields are remembered on this device
  useEffect(() => {
    const saved = localStorage.getItem(FIELDS_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after mount (no localStorage on the server)
    if (saved != null) setFields(parseLabelFields(saved));
  }, []);

  function toggleField(f: LabelField) {
    setFields((cur) => {
      const next = cur.includes(f) ? cur.filter((x) => x !== f) : LABEL_FIELDS.map((x) => x.id).filter((x) => x === f || cur.includes(x));
      localStorage.setItem(FIELDS_KEY, next.join(","));
      return next;
    });
  }

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter(
      (it) =>
        (!seg || it.type === seg) &&
        (view === "all" || !it.labelPrintedAt || selected.has(it.id)) &&
        (!term ||
          it.tag.toLowerCase().includes(term) ||
          it.category.toLowerCase().includes(term) ||
          productLabel(it.category, "hi").includes(term) ||
          it.supplier.toLowerCase().includes(term) ||
          it.name.toLowerCase().includes(term)),
    );
  }, [items, view, seg, q, selected]);

  const chosen = items.filter((it) => selected.has(it.id));
  const inSeg = seg ? items.filter((it) => it.type === seg) : items;
  const pendingCount = inSeg.filter((it) => !it.labelPrintedAt).length;
  // the segments in use, and any older one that still has stock; each with how many tags the list would show
  const inView = view === "all" ? items : items.filter((it) => !it.labelPrintedAt);
  const segs = [...new Set([...stockSegments().map((s) => s.id as string), ...items.map((it) => it.type)])].map((id) => ({ id, n: inView.filter((it) => it.type === id).length }));
  const segName = seg ? billTypeLabel(seg, lang) : "";

  function pickSegment(id: string) {
    setSeg(id);
    // print only what is on screen: tags ticked in another segment are let go
    if (id) setSelected((s) => new Set(items.filter((it) => it.type === id && s.has(it.id)).map((it) => it.id)));
  }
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
      f: fields.join(","),
    });
    router.push(`/print/labels?${sp}`);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
      {/* item picker */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-3">
          <div role="group" onKeyDown={choiceKeys} aria-label={tr("Segment", "सेगमेंट")} className="flex min-w-0 basis-full flex-wrap gap-1.5 sm:flex-1 sm:basis-0">
            {[{ id: "", n: inView.length }, ...segs].map((s) => (
              <Chip key={s.id} active={seg === s.id} onClick={() => pickSegment(s.id)}>
                {s.id ? billTypeLabel(s.id, lang) : tr("All", "सभी")}
                {s.n > 0 && <span className="opacity-70"> {s.n}</span>}
              </Chip>
            ))}
          </div>
          <ButtonLink href={seg ? `/goods/new?type=${encodeURIComponent(seg)}` : "/goods/new"} size="sm" className="max-sm:mt-1.5 max-sm:w-full">
            <Plus /> {seg ? tr(`New ${segName} tag`, `नया ${segName} टैग`) : tr("New tag", "नया टैग")}
          </ButtonLink>
        </div>
        <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "pending", label: `${tr("No label", "बिना लेबल")} (${pendingCount})` },
              { value: "all", label: `${tr("All stock", "सभी स्टॉक")} (${inSeg.length})` },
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
            title={
              !inSeg.length
                ? tr(`No ${segName ? segName + " " : ""}stock yet`, `अभी ${segName ? segName + " का " : ""}कोई स्टॉक नहीं`)
                : view === "pending" && !q.trim()
                  ? tr("Every item has a printed label", "सभी आइटम के लेबल छप चुके हैं")
                  : tr("No items found", "कोई आइटम नहीं मिला")
            }
            text={
              !inSeg.length
                ? tr("Add the stock: its tag number and barcode are made by themselves.", "स्टॉक जोड़ें: टैग नंबर और बारकोड अपने आप बनेंगे।")
                : view === "pending" && !q.trim()
                  ? tr("To reprint, choose “All stock”.", "दोबारा छापने के लिए “सभी स्टॉक” चुनें।")
                  : undefined
            }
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
                        {productLabel(it.category, lang)} <span className="text-[12.5px] font-normal text-muted">{billTypeLabel(it.type, lang)}</span>
                        {it.name && <span className="text-ink-2"> · {it.name}</span>}
                      </div>
                      <div className="num text-[12.5px] text-muted">
                        {it.tag}
                        {it.netWt > 0 && ` · ${grams(it.netWt)} · ${purityLabel(it.purity)}`}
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
          </div>
        </Card>

        {template === "tag2" ? (
          <Card className="p-4 text-[13px] text-ink-2">
            <div className="mb-1 font-medium">{tr("What this tag prints", "इस टैग पर क्या छपेगा")}</div>
            <div>
              <b>{tr("Front", "आगे")}:</b> {isOwner
                ? tr("barcode, logo, tag no., party name, purchase rate (MR)", "बारकोड, लोगो, टैग नं., पार्टी का नाम, खरीद भाव (MR)")
                : tr("barcode, logo, tag no.", "बारकोड, लोगो, टैग नं.")}
            </div>
            <div>
              <b>{tr("Back", "पीछे")}:</b> {tr("item, purity, labour, net weight", "आइटम, टंच, मज़दूरी, नेट वज़न")}
            </div>
          </Card>
        ) : (
        <Card className="p-4">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-medium text-ink-2">{tr("What to print on the tag", "टैग पर क्या छापें")}</span>
              <span className="text-[11.5px] text-muted">{tr("Tap to add or remove", "जोड़ने / हटाने के लिए दबाएँ")}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFields([]);
                localStorage.setItem(FIELDS_KEY, "");
              }}
              className={cn(
                "mb-2 flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all",
                fields.length === 0 ? "border-brand bg-brand-50 ring-2 ring-brand/15" : "border-line hover:border-line-strong",
              )}
            >
              <Lock className="mt-0.5 size-4 shrink-0 text-brand" />
              <span>
                <span className="block text-[14px] font-medium">{tr("Only barcode + tag number (private)", "सिर्फ़ बारकोड + टैग नंबर (प्राइवेट)")}</span>
                <span className="text-[12px] text-muted">
                  {tr(
                    "Others see just the number. The item’s details show only when you scan it in this app.",
                    "दूसरों को सिर्फ़ नंबर दिखेगा। आइटम की जानकारी सिर्फ़ इस ऐप में स्कैन करने पर दिखेगी।",
                  )}
                </span>
              </span>
            </button>
            <div className="mb-1.5 text-[12px] text-muted">{tr("Or also print:", "या ये भी छापें:")}</div>
            <div className="flex flex-wrap gap-1.5">
              {LABEL_FIELDS.filter((f) => isOwner || !("owner" in f)).map((f) => (
                <Chip key={f.id} active={fields.includes(f.id)} onClick={() => toggleField(f.id)} className="py-1 text-[12.5px]">
                  {f[lang]}
                </Chip>
              ))}
            </div>
            {isOwner && fields.some((f) => f === "supplier" || f === "prate" || f === "plabour") && (
              <p className="mt-2 rounded-lg bg-warn-50 px-3 py-2 text-[12px] text-warn">
                {tr(
                  "Customers can read the tag — purchase details will be visible to them.",
                  "ग्राहक टैग पढ़ सकते हैं — खरीद की जानकारी उन्हें भी दिखेगी।",
                )}
              </p>
            )}
            <p className="mt-2 text-[11.5px] text-muted">
              {tr(
                "The barcode holds only the tag number — any other scanner app shows just that. Scanning it on a bill here fills type, item and labour.",
                "बारकोड में सिर्फ़ टैग नंबर होता है — किसी और स्कैनर ऐप में बस वही दिखेगा। यहाँ बिल में स्कैन करते ही प्रकार, आइटम और मज़दूरी भर जाते हैं।",
              )}
            </p>
          </Card>
        )}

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
                  <Label item={it} template={template} code={code} shopName={shopName} priceCode={priceCode} fields={fields} lang={printLang} />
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

const FIELDS_KEY = "sg.labelFields";
