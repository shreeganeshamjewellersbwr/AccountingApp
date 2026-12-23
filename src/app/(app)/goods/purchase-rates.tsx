"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, IndianRupee, Upload } from "lucide-react";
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
  const [busy, setBusy] = useState(false);
  const [read, setRead] = useState<Read | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  async function download() {
    setBusy(true);
    try {
      const res = await itemsWithoutCost();
      if (!res.ok) return void toast.error(res.error);
      if (!res.data!.length)
        return void toast.success(
          t(
            "Every item in stock has its purchase details.",
            "स्टॉक के हर आइटम की खरीद जानकारी भरी है।",
          ),
        );
      const { default: writeXlsxFile } =
        await import("write-excel-file/browser");
      const blob = await writeXlsxFile(ratesSheets(res.data!)).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purchase-rates-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error(
        t(
          "Could not make the file. Try again.",
          "फ़ाइल नहीं बन पाई। फिर कोशिश करें।",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function choose(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setRead(null);
    try {
      if (!f.name.toLowerCase().endsWith(".xlsx"))
        throw new Error(
          t("Choose the Excel file (.xlsx).", "Excel फ़ाइल (.xlsx) चुनें।"),
        );
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const [first] = await readXlsxFile(f);
      if (!first) throw new Error(t("The file is empty.", "फ़ाइल खाली है।"));
      setRead({
        file: f.name,
        ...sheetToRates(first.data as Parameters<typeof sheetToRates>[0]),
      });
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : t("Could not read the file.", "फ़ाइल नहीं पढ़ पाए।"),
      );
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
      if (!res.data!.count) {
        toast.info(t("Nothing in the file was changed.", "फ़ाइल में कुछ बदला नहीं था।"));
        return;
      }
      toast.success(
        t(
          `Purchase details saved for ${res.data!.count} tags`,
          `${res.data!.count} टैग की खरीद जानकारी सेव हुई`,
        ),
      );
      setRead(null);
      router.refresh();
    });
  }

  return (
    <Card className="mb-5 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-3">
        <IndianRupee className="size-5 shrink-0 text-warn" />
        <div className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-auto">
          <div className="text-[14.5px] font-medium">
            {t(
              `${missing} items need purchase details`,
              `${missing} आइटम की खरीद जानकारी बाकी है`,
            )}
          </div>
          <div className="text-[12.5px] text-muted">
            {t(
              "Purchaser net weight, purchase rate, purchase labour, selling labour, supplier, date and bill no: download, fill the yellow columns in Excel, upload it back.",
              "खरीद नेट वज़न, खरीद रेट, खरीद मज़दूरी, बिक्री मज़दूरी, सप्लायर, तारीख और बिल नंबर: डाउनलोड करें, Excel में पीले कॉलम भरें, वापस अपलोड करें।",
            )}
          </div>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button
            size="sm"
            className="flex-1 sm:flex-none"
            onClick={download}
            disabled={busy || pending}
          >
            <Download /> {t("Download Excel", "Excel डाउनलोड करें")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 sm:flex-none"
            onClick={() => input.current?.click()}
            disabled={busy || pending}
          >
            <Upload />{" "}
            {busy ? (
              t("Please wait…", "रुकिए…")
            ) : (
              <>
                <span className="sm:hidden">
                  {t("Upload filled", "भरी अपलोड करें")}
                </span>
                <span className="hidden sm:inline">
                  {t("Upload filled Excel", "भरी Excel अपलोड करें")}
                </span>
              </>
            )}
          </Button>
        </div>
        <input
          ref={input}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          onChange={(e) => choose(e.target.files?.[0])}
        />
      </div>

      {read && (
        <div className="mt-4 space-y-3">
          <div className="text-[13.5px]">
            <span className="font-medium">{read.file}</span> ·{" "}
            {t(`${read.rows.length} filled`, `${read.rows.length} भरे`)}
            {read.empty > 0 && (
              <span className="text-muted">
                {" "}
                · {t(`${read.empty} left empty`, `${read.empty} खाली`)}
              </span>
            )}
            {read.errors.length > 0 && (
              <span className="text-danger">
                {" "}
                ·{" "}
                {t(
                  `${read.errors.length} to fix`,
                  `${read.errors.length} ठीक करनी हैं`,
                )}
              </span>
            )}
          </div>
          {read.errors.length > 0 && (
            <div
              role="alert"
              className="rounded-xl bg-danger-50 px-3 py-2 text-[12.5px] text-danger"
            >
              {read.errors.slice(0, 12).map((e) => (
                <div key={e}>{e}</div>
              ))}
              {read.errors.length > 12 && (
                <div>
                  {t(
                    `…and ${read.errors.length - 12} more`,
                    `…और ${read.errors.length - 12}`,
                  )}
                </div>
              )}
              <div className="mt-1 font-medium">
                {t(
                  "Fix these rows in the file and choose it again.",
                  "फ़ाइल में ये लाइन ठीक करके फिर चुनें।",
                )}
              </div>
            </div>
          )}
          <Button
            onClick={save}
            disabled={
              pending || read.rows.length === 0 || read.errors.length > 0
            }
          >
            {pending
              ? t("Saving…", "सेव हो रहा…")
              : t(
                  `Save ${read.rows.length} rows`,
                  `${read.rows.length} लाइन सेव करें`,
                )}
          </Button>
        </div>
      )}
    </Card>
  );
}
