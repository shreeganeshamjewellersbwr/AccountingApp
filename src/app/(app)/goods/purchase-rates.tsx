"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, IndianRupee, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { itemsWithoutCost, savePurchaseRates } from "@/app/actions/items";
import { useT } from "@/components/lang";
import { Button, Card } from "@/components/ui";
import { ratesSheets, sheetToRates, type RateRow } from "@/lib/stock-import";

type Read = { file: string; rows: RateRow[]; errors: string[]; empty: number };

/** owner: fill the purchase rates the staff left out, for many tags at once, in Excel */
export function PurchaseRates({ missing }: { missing: number }) {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [read, setRead] = useState<Read | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  async function download() {
    setBusy(true);
    try {
      const res = await itemsWithoutCost();
      if (!res.ok) return void toast.error(res.error);
      if (!res.data!.length) return void toast.success(t("Every item in stock has its purchase rate.", "स्टॉक के हर आइटम का खरीद रेट भरा है।"));
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      const blob = await writeXlsxFile(ratesSheets(res.data!)).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purchase-rates-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error(t("Could not make the file. Try again.", "फ़ाइल नहीं बन पाई। फिर कोशिश करें।"));
    } finally {
      setBusy(false);
    }
  }

  async function choose(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setRead(null);
    try {
      if (!f.name.toLowerCase().endsWith(".xlsx")) throw new Error(t("Choose the Excel file (.xlsx).", "Excel फ़ाइल (.xlsx) चुनें।"));
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const [first] = await readXlsxFile(f);
      if (!first) throw new Error(t("The file is empty.", "फ़ाइल खाली है।"));
      setRead({ file: f.name, ...sheetToRates(first.data as Parameters<typeof sheetToRates>[0]) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Could not read the file.", "फ़ाइल नहीं पढ़ पाए।"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  function save() {
    if (!read?.rows.length) return;
    start(async () => {
      const res = await savePurchaseRates(read.rows);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t(`Purchase rates saved for ${res.data!.count} tags`, `${res.data!.count} टैग के खरीद रेट सेव हुए`));
      setRead(null);
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <Card className="mb-5 flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
        <IndianRupee className="size-5 shrink-0 text-warn" />
        <div className="min-w-0 flex-1 text-[14px]">
          {t(`${missing} items in stock have no purchase rate yet`, `स्टॉक के ${missing} आइटम का खरीद रेट अभी नहीं भरा`)}
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          {t("Fill purchase rates", "खरीद रेट भरें")}
        </Button>
      </Card>
    );
  }

  return (
    <Card className="mb-5 p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[16px] font-semibold text-ink">{t("Purchase rates", "खरीद रेट")}</h3>
          <p className="text-[12.5px] text-muted">
            {t(
              `1. Download the list (${missing} tags)  2. Fill the yellow columns in Excel  3. Choose the file here. Rows left empty stay on the list.`,
              `1. सूची डाउनलोड करें (${missing} टैग)  2. Excel में पीले कॉलम भरें  3. यहाँ फ़ाइल चुनें। खाली छोड़ी लाइन सूची में बनी रहेंगी।`,
            )}
          </p>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label={t("Close", "बंद करें")}>
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={download} disabled={busy || pending}>
          <Download /> {t("Download list to fill", "भरने की सूची डाउनलोड करें")}
        </Button>
        <Button size="sm" onClick={() => input.current?.click()} disabled={busy || pending}>
          <Upload /> {busy ? t("Please wait…", "रुकिए…") : t("Choose filled file", "भरी हुई फ़ाइल चुनें")}
        </Button>
        <input ref={input} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => choose(e.target.files?.[0])} />
      </div>
      <ul className="mt-3 list-disc space-y-0.5 pl-5 text-[12px] text-muted">
        <li>{t("Sold by weight: Purchase Rate and Purchase Labour, ₹ per gram (like 152 and 10)", "वज़न वाले: खरीद रेट और खरीद लेबर, ₹ प्रति ग्राम (जैसे 152 और 10)")}</li>
        <li>{t("Sold at MRP: Purchase Price, ₹ per piece", "MRP वाले: खरीद कीमत, ₹ प्रति पीस")}</li>
      </ul>

      {read && (
        <div className="mt-4 space-y-3">
          <div className="text-[13.5px]">
            <span className="font-medium">{read.file}</span> · {t(`${read.rows.length} filled`, `${read.rows.length} भरे`)}
            {read.empty > 0 && <span className="text-muted"> · {t(`${read.empty} left empty`, `${read.empty} खाली`)}</span>}
            {read.errors.length > 0 && <span className="text-danger"> · {t(`${read.errors.length} to fix`, `${read.errors.length} ठीक करनी हैं`)}</span>}
          </div>
          {read.errors.length > 0 && (
            <div role="alert" className="rounded-xl bg-danger-50 px-3 py-2 text-[12.5px] text-danger">
              {read.errors.slice(0, 12).map((e) => (
                <div key={e}>{e}</div>
              ))}
              {read.errors.length > 12 && <div>{t(`…and ${read.errors.length - 12} more`, `…और ${read.errors.length - 12}`)}</div>}
              <div className="mt-1 font-medium">{t("Fix these rows in the file and choose it again.", "फ़ाइल में ये लाइन ठीक करके फिर चुनें।")}</div>
            </div>
          )}
          <Button onClick={save} disabled={pending || read.rows.length === 0 || read.errors.length > 0}>
            {pending ? t("Saving…", "सेव हो रहा…") : t(`Save ${read.rows.length} purchase rates`, `${read.rows.length} खरीद रेट सेव करें`)}
          </Button>
        </div>
      )}
    </Card>
  );
}
