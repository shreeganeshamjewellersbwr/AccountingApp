"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCheck,
  Crosshair,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { markLabelsPrinted } from "@/app/actions/labels";
import {
  Label,
  TEMPLATES,
  type CodeType,
  type LabelItem,
  type LabelTemplate,
} from "@/components/labels";
import type { LabelField } from "@/lib/label-fields";
import { useLang, useT } from "@/components/lang";
import { Button } from "@/components/ui";
import type { Lang } from "@/lib/i18n";
import {
  CALIBRATE_JOB,
  helperStatus,
  printerBits,
  rasterLabel,
  sendToPrinter,
  tsplJob,
} from "@/lib/tag-printer";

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

  // Folding tags go straight to the label printer when the SGJ Tag Printer helper runs on this computer
  const [helper, setHelper] = useState<"checking" | "ready" | "none">(
    template === "tag2" ? "checking" : "none",
  );
  const [sending, setSending] = useState(false);
  // Chrome said no to this site reaching the computer (Allow was not pressed)
  const [blocked, setBlocked] = useState(false);
  const tagPrinter = template === "tag2";
  async function findHelper() {
    const s = await helperStatus();
    const ok = !!s?.ok;
    setHelper(ok ? "ready" : "none");
    if (!ok) setBlocked(await accessBlocked());
    return ok;
  }
  useEffect(() => {
    if (!tagPrinter) return;
    let live = true;
    helperStatus().then(async (s) => {
      if (!live) return;
      setHelper(s?.ok ? "ready" : "none");
      if (!s?.ok) setBlocked(await accessBlocked());
    });
    return () => {
      live = false;
    };
  }, [tagPrinter]);
  const direct = helper === "ready";

  // Fine position for label printers: + moves the print down the tag, in mm.
  // Kept on this computer only, since it depends on the printer and the roll.
  // v3: the page became the real 15 mm tag; offsets saved for the old 18 mm page start again from 0
  // straight-to-printer has its own, since its starting place is the approved print
  const offsetKey = direct
    ? "sgj-tagprinter-offset"
    : `sgj-label-offset-v3-${template}`;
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
    return () => style.remove();
  }, [t.page]);

  // the print dialog opens by itself, except for folding tags (they go to the label printer)
  useEffect(() => {
    if (!items.length || tagPrinter) return;
    // give barcodes a moment to draw, then open the print dialog once
    const timer = setTimeout(() => window.print(), 700);
    return () => clearTimeout(timer);
  }, [items.length, tagPrinter]);

  async function printDirect() {
    setSending(true);
    try {
      // not found when the page opened: look again (just installed, or Allow pressed late)
      if (!direct && !(await findHelper())) return;
      const boxes = Array.from(
        document.querySelectorAll<HTMLElement>(".label-sheet .label-box"),
      );
      const tags = [];
      for (const box of boxes)
        tags.push(printerBits(await rasterLabel(box), Math.round(offset * 8)));
      await sendToPrinter(tsplJob(tags));
      toast.success(
        tr(
          `${tags.length} tag(s) sent to the printer`,
          `${tags.length} टैग प्रिंटर को भेजे`,
        ),
      );
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : tr("Could not print.", "प्रिंट नहीं हुआ।"),
      );
    } finally {
      setSending(false);
    }
  }

  async function calibrate() {
    // the printer feeds until its sensor sees a gap; if it cannot, only the power switch stops it
    const go = window.confirm(
      tr(
        "The printer will feed a few blank tags to measure them. Stay near it: if more than 5 come out, switch the printer OFF at once. Start?",
        "प्रिंटर नापने के लिए कुछ खाली टैग निकालेगा। पास खड़े रहें: 5 से ज़्यादा निकलें तो तुरंत प्रिंटर बंद कर दें। शुरू करें?",
      ),
    );
    if (!go) return;
    setSending(true);
    try {
      await sendToPrinter(CALIBRATE_JOB());
      toast.success(
        tr(
          "The printer is measuring the tags — tear off the blank ones it feeds.",
          "प्रिंटर टैग नाप रहा है — जो खाली टैग निकलें उन्हें फाड़ दें।",
        ),
      );
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : tr("Could not reach the printer.", "प्रिंटर तक नहीं पहुँचे।"),
      );
    } finally {
      setSending(false);
    }
  }

  function mark() {
    start(async () => {
      const res = await markLabelsPrinted(items.map((i) => i.id));
      if (!res.ok) return void toast.error(res.error);
      setMarked(true);
      toast.success(
        tr(
          `${res.data!.count} item(s) marked “label printed”`,
          `${res.data!.count} आइटम “लेबल छपा” मार्क हुए`,
        ),
      );
    });
  }

  return (
    <div className="label-page min-h-dvh bg-canvas">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <Button variant="ghost" onClick={() => router.push("/barcode")}>
          <ArrowLeft /> {tr("Barcode", "बारकोड")}
        </Button>
        <div className="text-[13.5px] text-ink-2">
          {items.length} {tr("labels", "लेबल")} · {t.name[lang]} ·{" "}
          <span className="num">{t.size[lang]}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canNudge && (
            <div className="flex items-center gap-0.5 rounded-lg border border-line px-1 py-0.5">
              <Button
                variant="ghost"
                onClick={() => nudge(-0.5)}
                aria-label={tr("Move print up", "छपाई ऊपर करें")}
              >
                <ArrowUp />
              </Button>
              <span className="num min-w-[96px] text-center text-[12.5px] text-ink-2">
                {offset === 0
                  ? tr("Position: normal", "जगह: सामान्य")
                  : offset > 0
                    ? tr(`${offset} mm lower`, `${offset} mm नीचे`)
                    : tr(`${-offset} mm higher`, `${-offset} mm ऊपर`)}
              </span>
              <Button
                variant="ghost"
                onClick={() => nudge(0.5)}
                aria-label={tr("Move print down", "छपाई नीचे करें")}
              >
                <ArrowDown />
              </Button>
            </div>
          )}
          <Button
            variant="outline"
            onClick={mark}
            disabled={pending || marked || !items.length}
          >
            <CheckCheck />{" "}
            {marked
              ? tr("Marked", "मार्क हो गया")
              : tr("Printed — mark them", "छप गए — मार्क करें")}
          </Button>
          {tagPrinter && !direct && helper !== "checking" && (
            <Button
              variant="outline"
              onClick={() => window.print()}
              disabled={!items.length}
            >
              {tr("Print window", "प्रिंट विंडो")}
            </Button>
          )}
          {direct && (
            <Button
              variant="outline"
              onClick={calibrate}
              disabled={sending}
              title={tr(
                "After a new roll, or if tags slip",
                "नया रोल लगाने पर, या टैग खिसकें तो",
              )}
            >
              <Crosshair /> {tr("Calibrate", "कैलिब्रेट")}
            </Button>
          )}
          {tagPrinter ? (
            <Button
              onClick={printDirect}
              disabled={!items.length || sending || helper === "checking"}
            >
              <Printer />{" "}
              {sending
                ? tr("Printing…", "छप रहा…")
                : tr(`Print ${items.length} tag(s)`, `${items.length} टैग छापें`)}
            </Button>
          ) : (
            <Button onClick={() => window.print()} disabled={!items.length}>
              <Printer /> {tr("Print", "प्रिंट")}
            </Button>
          )}
        </div>
      </div>

      <div className="no-print mx-auto max-w-3xl px-4 pt-3 text-center text-[12.5px] text-muted">
        {direct
          ? tr(
              "Tags go straight to the label printer. Tags slipping across two? Press Calibrate once. Print a little high or low? Use ↑ ↓.",
              "टैग सीधे लेबल प्रिंटर पर छपते हैं। टैग दो पर खिसकें तो एक बार “कैलिब्रेट” दबाएँ। छपाई थोड़ी ऊपर या नीचे हो तो ↑ ↓ दबाएँ।",
            )
          : tr(
              template === "a4"
                ? `In the print dialog set paper size “A4”, margins “None”, scale 100%.`
                : `In the print dialog set paper size “${template === "tag2" ? "SGJ Tag 15 (91 × 15 mm)" : t.size.en}”, margins “None”, scale 100%. Print too high or low? Use the ↑ ↓ buttons above.`,
              template === "a4"
                ? `प्रिंट डायलॉग में पेपर साइज़ “A4” और मार्जिन “कोई नहीं / None” रखें, स्केल 100%।`
                : `प्रिंट डायलॉग में पेपर साइज़ “${template === "tag2" ? "SGJ Tag 15 (91 × 15 mm)" : t.size.en}” और मार्जिन “कोई नहीं / None” रखें, स्केल 100%। छपाई ऊपर या नीचे हो तो ऊपर के ↑ ↓ बटन दबाएँ।`,
            )}
        {helper === "checking" && (
          <div className="mt-1 font-medium text-ink">
            {tr(
              "Looking for the tag printer… If Chrome asks, press Allow.",
              "टैग प्रिंटर ढूँढ रहे हैं… Chrome पूछे तो “Allow” दबाएँ।",
            )}
          </div>
        )}
        {tagPrinter && helper === "none" && (
          <div className="mx-auto mt-3 max-w-xl rounded-xl border border-line bg-surface p-4 text-left text-[13.5px] text-ink-2">
            {blocked ? (
              <>
                <div className="font-semibold text-ink">
                  {tr(
                    "Chrome is blocking the tag printer",
                    "Chrome टैग प्रिंटर को रोक रहा है",
                  )}
                </div>
                <div className="mt-1">
                  {tr(
                    "Click the icon left of the web address → Site settings → “Local network access” (or “Apps on device”) → Allow. Then press Print again.",
                    "वेब पते के बाईं ओर के निशान पर क्लिक करें → Site settings → “Local network access” (या “Apps on device”) → Allow। फिर से Print दबाएँ।",
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="font-semibold text-ink">
                  {tr(
                    "The tag printer is not set up on this computer",
                    "इस कंप्यूटर पर टैग प्रिंटर सेट नहीं है",
                  )}
                </div>
                <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                  <li>
                    <a
                      className="font-semibold text-brand underline"
                      href="/bat_file"
                    >
                      {tr("Download the setup file", "सेटअप फ़ाइल डाउनलोड करें")}
                    </a>{" "}
                    {tr("(once per computer).", "(हर कंप्यूटर पर एक बार)।")}
                  </li>
                  <li>
                    {tr(
                      "Open it. If Windows warns, press “More info” → “Run anyway”. Press Enter when it shows the printer.",
                      "उसे खोलें। Windows चेतावनी दे तो “More info” → “Run anyway” दबाएँ। प्रिंटर का नाम दिखे तो Enter दबाएँ।",
                    )}
                  </li>
                  <li>
                    {tr(
                      "Come back and press Print. If Chrome asks, press Allow.",
                      "वापस आकर Print दबाएँ। Chrome पूछे तो Allow दबाएँ।",
                    )}
                  </li>
                </ol>
              </>
            )}
          </div>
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
            className={
              canNudge
                ? "overflow-hidden shadow-[0_4px_14px_-6px_rgb(0_0_0/0.35)] ring-1 ring-black/10 print:shadow-none print:ring-0"
                : ""
            }
            style={
              canNudge ? { width: `${t.w}mm`, height: `${t.h}mm` } : undefined
            }
          >
            <div
              style={
                offset && canNudge
                  ? { transform: `translateY(${offset}mm)` }
                  : undefined
              }
            >
              <Label
                lang={printLang}
                item={it}
                template={template}
                code={code}
                shopName={shopName}
                priceCode={priceCode}
                fields={fields}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** has Chrome been told not to let this site reach this computer? (names differ by Chrome version) */
async function accessBlocked(): Promise<boolean> {
  for (const name of [
    "loopback-network",
    "local-network-access",
    "local-network",
  ]) {
    try {
      const s = await navigator.permissions.query({
        name: name as PermissionName,
      });
      return s.state === "denied";
    } catch {
      // this Chrome does not know that name
    }
  }
  return false;
}
