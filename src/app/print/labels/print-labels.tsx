"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, CheckCheck, Printer } from "lucide-react";
import { toast } from "sonner";
import { markLabelsPrinted } from "@/app/actions/labels";
import { Label, TEMPLATES, type CodeType, type LabelItem, type LabelTemplate } from "@/components/labels";
import type { LabelField } from "@/lib/label-fields";
import { useLang, useT } from "@/components/lang";
import { Button } from "@/components/ui";
import type { Lang } from "@/lib/i18n";

export function PrintLabels({
  items,
  template,
  code,
  fields,
  shopName,
  priceCode,
  printLang,
}: {
  items: LabelItem[];
  template: LabelTemplate;
  code: CodeType;
  fields: LabelField[];
  shopName: string;
  /** secret price code, owner only */
  priceCode: string;
  printLang: Lang;
}) {
  const router = useRouter();
  const tr = useT();
  const lang = useLang();
  const [pending, start] = useTransition();
  const [marked, setMarked] = useState(false);
  const t = TEMPLATES[template];

  // Fine position for label printers: + moves the print down the tag, in mm.
  // Kept on this computer only, since it depends on the printer and the roll.
  // v3: the page became the real 15 mm tag; offsets saved for the old 18 mm page start again from 0
  const offsetKey = `sgj-label-offset-v3-${template}`;
  const canNudge = template !== "a4";
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const saved = Number(localStorage.getItem(offsetKey));
    // read once after mount: there is no localStorage on the server
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Number.isFinite(saved)) setOffset(saved);
  }, [offsetKey]);
  function nudge(by: number) {
    const next = Math.max(-5, Math.min(5, Math.round((offset + by) * 10) / 10));
    localStorage.setItem(offsetKey, String(next));
    setOffset(next);
  }

  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `${t.page}
      @media print {
        html, body { background: #fff !important; margin: 0 !important; height: auto !important; min-height: 0 !important; }
        .label-page { min-height: 0 !important; }
        .label-sheet { padding: 0 !important; gap: 0 !important; background: none !important; }
        .label-sheet .label-box { box-shadow: none !important; outline: none !important; }
        /* one label per page — but no page break after the last one, or a blank page comes out */
        .label-sheet.single > *:not(:last-child) { break-after: page; page-break-after: always; }
      }`;
    document.head.appendChild(style);
    // give barcodes a moment to draw, then open the print dialog once
    const timer = setTimeout(() => items.length && window.print(), 700);
    return () => {
      clearTimeout(timer);
      style.remove();
    };
  }, [t.page, items.length]);

  function mark() {
    start(async () => {
      const res = await markLabelsPrinted(items.map((i) => i.id));
      if (!res.ok) return void toast.error(res.error);
      setMarked(true);
      toast.success(tr(`${res.data!.count} item(s) marked “label printed”`, `${res.data!.count} आइटम “लेबल छपा” मार्क हुए`));
    });
  }

  return (
    <div className="label-page min-h-dvh bg-canvas">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <Button variant="ghost" onClick={() => router.push("/barcode")}>
          <ArrowLeft /> {tr("Barcode", "बारकोड")}
        </Button>
        <div className="text-[13.5px] text-ink-2">
          {items.length} {tr("labels", "लेबल")} · {t.name[lang]} · <span className="num">{t.size[lang]}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canNudge && (
            <div className="flex items-center gap-0.5 rounded-lg border border-line px-1 py-0.5">
              <Button variant="ghost" onClick={() => nudge(-0.5)} aria-label={tr("Move print up", "छपाई ऊपर करें")}>
                <ArrowUp />
              </Button>
              <span className="num min-w-[96px] text-center text-[12.5px] text-ink-2">
                {offset === 0
                  ? tr("Position: normal", "जगह: सामान्य")
                  : offset > 0
                    ? tr(`${offset} mm lower`, `${offset} mm नीचे`)
                    : tr(`${-offset} mm higher`, `${-offset} mm ऊपर`)}
              </span>
              <Button variant="ghost" onClick={() => nudge(0.5)} aria-label={tr("Move print down", "छपाई नीचे करें")}>
                <ArrowDown />
              </Button>
            </div>
          )}
          <Button variant="outline" onClick={mark} disabled={pending || marked || !items.length}>
            <CheckCheck /> {marked ? tr("Marked", "मार्क हो गया") : tr("Printed — mark them", "छप गए — मार्क करें")}
          </Button>
          <Button onClick={() => window.print()} disabled={!items.length}>
            <Printer /> {tr("Print", "प्रिंट")}
          </Button>
        </div>
      </div>

      <div className="no-print mx-auto max-w-3xl px-4 pt-3 text-center text-[12.5px] text-muted">
        {tr(
          template === "a4"
            ? `In the print dialog set paper size “A4”, margins “None”, scale 100%.`
            : `In the print dialog set paper size “${template === "tag2" ? "SGJ Tag 15 (91 × 15 mm)" : t.size.en}”, margins “None”, scale 100%. Print too high or low? Use the ↑ ↓ buttons above.`,
          template === "a4"
            ? `प्रिंट डायलॉग में पेपर साइज़ “A4” और मार्जिन “कोई नहीं / None” रखें, स्केल 100%।`
            : `प्रिंट डायलॉग में पेपर साइज़ “${template === "tag2" ? "SGJ Tag 15 (91 × 15 mm)" : t.size.en}” और मार्जिन “कोई नहीं / None” रखें, स्केल 100%। छपाई ऊपर या नीचे हो तो ऊपर के ↑ ↓ बटन दबाएँ।`,
        )}
      </div>

      <div
        className={
          template === "a4"
            ? "label-sheet mx-auto grid w-[210mm] grid-cols-3 justify-center bg-white p-[8.5mm_0] print:w-auto"
            : "label-sheet single flex flex-col items-center gap-3 p-6"
        }
      >
        {items.map((it) => (
          <div
            key={it.id}
            className={canNudge ? "overflow-hidden shadow-[0_4px_14px_-6px_rgb(0_0_0/0.35)] ring-1 ring-black/10 print:shadow-none print:ring-0" : ""}
            style={canNudge ? { width: `${t.w}mm`, height: `${t.h}mm` } : undefined}
          >
            <div style={offset && canNudge ? { transform: `translateY(${offset}mm)` } : undefined}>
              <Label lang={printLang} item={it} template={template} code={code} shopName={shopName} priceCode={priceCode} fields={fields} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
