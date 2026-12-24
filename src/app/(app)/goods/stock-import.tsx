"use client";

import { choiceKeys } from "@/components/client-ui";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { importItems } from "@/app/actions/items";
import { useLang, useT } from "@/components/lang";
import { Button, Card, cn } from "@/components/ui";
import { billTypeLabel, type BillType } from "@/lib/billing";
import { stockSegments } from "@/lib/segments";
import { parseCsv, RATES_SHEET, segmentFromSheet, sheetToRows, templateDropdowns, templateNotes, templateSheets, type ImportResult } from "@/lib/stock-import";

/** add many stock entries of one segment at once from an Excel (.xlsx) file */
export function StockImport({ defaultType, products = {}, suppliers = [], isOwner }: { defaultType?: string; products?: Record<string, string[]>; suppliers?: string[]; isOwner: boolean }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const segs = stockSegments();
  const [open, setOpen] = useState(false);
  const [segment, setSegment] = useState<BillType>(segs.find((s) => s.id === defaultType)?.id ?? segs[0]?.id ?? "925");
  const segName = billTypeLabel(segment, lang);
  const [file, setFile] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [reading, setReading] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  async function downloadTemplate() {
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      const own = products[segment] ?? [];
      // Item, Purity and Supplier come as dropdowns, so the names always match the app
      const blob = await writeXlsxFile(templateSheets(segment, own, isOwner, suppliers), { features: [templateDropdowns(segment, own, isOwner, suppliers)] } as never).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `stock-${billTypeLabel(segment, "en").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase()}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error(t("Could not make the template. Try again.", "टेम्पलेट नहीं बन पाया। फिर कोशिश करें।"));
    }
  }

  async function read(f: File | undefined) {
    if (!f) return;
    setReading(true);
    setResult(null);
    setFile(f.name);
    try {
      const lower = f.name.toLowerCase();
      let table: (string | number | boolean | Date | null)[][];
      let seg = segment;
      if (lower.endsWith(".csv")) table = parseCsv(await f.text());
      else if (lower.endsWith(".xlsx")) {
        const { default: readXlsxFile } = await import("read-excel-file/browser");
        const [first] = await readXlsxFile(f);
        if (!first) throw new Error(t("The file is empty.", "फ़ाइल खाली है।"));
        if (first.sheet === RATES_SHEET) {
          throw new Error(t("This is the purchase rates file. The owner chooses it on the Stock page, under Purchase rates.", "यह खरीद रेट की फ़ाइल है। मालिक इसे स्टॉक पेज पर “खरीद रेट” में चुनें।"));
        }
        // a segment's template carries its segment in the sheet name
        const fromFile = segmentFromSheet(first.sheet);
        if (fromFile) seg = fromFile;
        table = first.data as typeof table;
      } else throw new Error(t("Choose the Excel file (.xlsx).", "Excel फ़ाइल (.xlsx) चुनें।"));
      setSegment(seg);
      setResult(sheetToRows(table, seg));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Could not read the file.", "फ़ाइल नहीं पढ़ पाए।"));
      setFile("");
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  }

  function add() {
    if (!result?.rows.length) return;
    start(async () => {
      const res = await importItems(result.rows);
      if (!res.ok) return void toast.error(res.error);
      const { count, first, last } = res.data!;
      toast.success(t(`${count} entries added · ${first} to ${last}`, `${count} एंट्री जुड़ीं · ${first} से ${last}`));
      setResult(null);
      setFile("");
      setOpen(false);
      router.push("/barcode");
    });
  }

  if (!open) {
    return (
      <Button variant="outline" className="mb-4" onClick={() => setOpen(true)}>
        <FileSpreadsheet /> {t("Add many from Excel", "Excel से कई एक साथ जोड़ें")}
      </Button>
    );
  }

  const rows = result?.rows ?? [];
  return (
    <Card className="mb-4 w-full min-w-0 p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[16px] font-semibold text-ink">{t("Add stock from Excel", "Excel से स्टॉक जोड़ें")}</h3>
          <p className="text-[12.5px] text-muted">{t("One row = one entry = one tag.", "एक लाइन = एक एंट्री = एक टैग।")}</p>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label={t("Close", "बंद करें")}>
          <X className="size-4" />
        </button>
      </div>

      <div className="mb-1.5 text-[13.5px] font-medium">{t("1. Which segment?", "1. कौन सा सेगमेंट?")}</div>
      <div role="radiogroup" onKeyDown={choiceKeys} className="mb-3 flex flex-wrap gap-1.5">
        {segs.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={segment === s.id}
            onClick={() => {
              setSegment(s.id);
              setResult(null);
              setFile("");
            }}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[13.5px] font-medium transition-colors",
              segment === s.id ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-line-strong",
            )}
          >
            {billTypeLabel(s.id, lang)}
          </button>
        ))}
      </div>
      <div className="mb-1.5 text-[13.5px] font-medium">{t("2. Download, fill in Excel, choose the file", "2. डाउनलोड करें, Excel में भरें, फ़ाइल चुनें")}</div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={downloadTemplate}>
          <Download /> {t(`Download ${segName} template`, `${segName} टेम्पलेट डाउनलोड करें`)}
        </Button>
        <Button size="sm" onClick={() => input.current?.click()} disabled={reading || pending}>
          <Upload /> {reading ? t("Reading…", "पढ़ रहा…") : t("Choose filled Excel file", "भरी हुई Excel फ़ाइल चुनें")}
        </Button>
        <input ref={input} type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => read(e.target.files?.[0])} />
      </div>
      <ul className="mt-3 list-disc space-y-0.5 pl-5 text-[12px] text-muted">
        {templateNotes(segment, isOwner).map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>

      {result && (
        <div className="mt-4 space-y-3">
          <div className="text-[13.5px]">
            <span className="font-medium">{file}</span> · {segName} · {t(`${rows.length} rows ready`, `${rows.length} लाइन तैयार`)}
            {result.errors.length > 0 && <span className="text-danger"> · {t(`${result.errors.length} to fix`, `${result.errors.length} ठीक करनी हैं`)}</span>}
          </div>
          {result.errors.length > 0 && (
            <div role="alert" className="rounded-xl bg-danger-50 px-3 py-2 text-[12.5px] text-danger">
              {result.errors.slice(0, 12).map((e) => (
                <div key={e}>{e}</div>
              ))}
              {result.errors.length > 12 && <div>{t(`…and ${result.errors.length - 12} more`, `…और ${result.errors.length - 12}`)}</div>}
              <div className="mt-1 font-medium">{t("Fix these rows in the file and choose it again.", "फ़ाइल में ये लाइन ठीक करके फिर चुनें।")}</div>
            </div>
          )}
          {result.unknownColumns.length > 0 && (
            <div className="text-[12px] text-muted">{t("Columns skipped: ", "छोड़े गए कॉलम: ")}{result.unknownColumns.join(", ")}</div>
          )}
          {rows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-[12.5px]">
                <thead className="bg-surface-2 text-left text-muted">
                  <tr>
                    <th className="px-2.5 py-1.5">{t("Row", "लाइन")}</th>
                    <th className="px-2.5 py-1.5">{t("Type", "प्रकार")}</th>
                    <th className="px-2.5 py-1.5">{t("Item", "आइटम")}</th>
                    <th className="px-2.5 py-1.5 text-right">{t("Pcs", "पीस")}</th>
                    {isOwner && <th className="px-2.5 py-1.5 text-right">{t("Purchaser net g", "खरीद नेट g")}</th>}
                    <th className="px-2.5 py-1.5 text-right">{t("S Net g", "S नेट g")}</th>
                    {isOwner && <th className="px-2.5 py-1.5 text-right">{t("Purchase labour", "खरीद मज़दूरी")}</th>}
                    <th className="px-2.5 py-1.5 text-right">{t("Selling labour / MRP", "बिक्री मज़दूरी / MRP")}</th>
                    <th className="px-2.5 py-1.5">{t("Supplier", "सप्लायर")}</th>
                    <th className="px-2.5 py-1.5">{t("Tag", "टैग")}</th>
                  </tr>
                </thead>
                <tbody className="num">
                  {rows.slice(0, 8).map((r) => (
                    <tr key={r.row} className="border-t border-line">
                      <td className="px-2.5 py-1.5 text-muted">{r.row}</td>
                      <td className="px-2.5 py-1.5">{billTypeLabel(r.type, lang)}</td>
                      <td className="px-2.5 py-1.5">{r.category}{r.name ? ` · ${r.name}` : ""}</td>
                      <td className="px-2.5 py-1.5 text-right">{r.pcs}</td>
                      {isOwner && <td className="px-2.5 py-1.5 text-right text-muted">{r.supplierNetWt ? r.supplierNetWt.toFixed(3) : "—"}</td>}
                      <td className="px-2.5 py-1.5 text-right">{r.grossWt === 0 ? "—" : r.grossWt.toFixed(3)}</td>
                      {isOwner && <td className="px-2.5 py-1.5 text-right text-muted">{r.purchaseLabourG ?? "—"}</td>}
                      <td className="px-2.5 py-1.5 text-right">{r.grossWt === 0 ? `₹${(r.fixedSalePrice ?? 0) / r.pcs}` : r.labour}</td>
                      <td className="px-2.5 py-1.5">{r.supplier}</td>
                      <td className="px-2.5 py-1.5">{r.tag || t("auto", "अपने आप")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 8 && <div className="border-t border-line px-2.5 py-1.5 text-[12px] text-muted">{t(`…and ${rows.length - 8} more`, `…और ${rows.length - 8}`)}</div>}
            </div>
          )}
          <Button onClick={add} disabled={pending || rows.length === 0 || result.errors.length > 0}>
            {pending ? t("Adding…", "जोड़ रहे…") : t(`Add ${rows.length} entries`, `${rows.length} एंट्री जोड़ें`)}
          </Button>
        </div>
      )}
    </Card>
  );
}
