"use client";

import { purityLabel } from "@/lib/calc";
import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, ReceiptText, ScanBarcode, Search } from "lucide-react";
import { toast } from "sonner";
import { ItemThumb } from "@/components/item-thumb";
import { ScannerDialog } from "@/components/scanner-dialog";
import { useLang, useT } from "@/components/lang";
import { Badge, Button, ButtonLink, Card, Input, Row } from "@/components/ui";
import { catLabel } from "@/lib/categories";
import { addLineToDraft, draftLineFromItem } from "@/lib/bill-draft";
import { salePrice, type PricingBasis } from "@/lib/calc";
import { grams, rs } from "@/lib/format";

type Found = {
  id: number;
  tag: string;
  category: string;
  name: string;
  pcs: number;
  grossWt: number;
  netWt: number;
  purity: number;
  fineWt: number;
  labourType: string;
  labour: number;
  stoneCharge: number;
  fixedSalePrice: number | null;
  thumbUrl: string | null;
  status: string;
  billNo: number | null;
};

export function ScanLookup({ rateKg, basis }: { rateKg: number; basis: PricingBasis }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [history, setHistory] = useState<Found[]>([]);

  const lookup = useCallback(async (tag: string) => {
    setOpen(false);
    const res = await fetch(`/api/items/search?tag=${encodeURIComponent(tag)}&all=1`);
    if (!res.ok) return void toast.error(t("Search failed", "खोज नहीं हो पाई"));
    const it = ((await res.json()) as { items: Found[] }).items[0];
    if (!it) {
      setFound(null);
      setMissing(tag);
      return;
    }
    setMissing(null);
    setFound(it);
    setHistory((h) => [it, ...h.filter((x) => x.id !== it.id)].slice(0, 8));
  }, [t]);

  const price = found ? salePrice(found, rateKg, basis) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="space-y-4">
        <Card className="p-5">
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <span className="flex size-16 items-center justify-center rounded-3xl bg-gold-50 text-gold ring-1 ring-gold/25">
              <ScanBarcode className="size-8" strokeWidth={1.5} />
            </span>
            <div>
              <div className="font-display text-[18px] font-semibold">{t("Read a tag", "टैग पढ़ें")}</div>
              <p className="text-[13px] text-muted">
                {t("A USB / Bluetooth scanner types into the box below by itself", "USB / Bluetooth स्कैनर नीचे के बॉक्स में अपने आप लिख देगा")}
              </p>
            </div>
            <Button size="lg" onClick={() => setOpen(true)}>
              <Camera /> {t("Scan with camera", "कैमरा से स्कैन करें")}
            </Button>
          </div>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) {
                lookup(text.trim());
                setText("");
              }
            }}
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Tag number (e.g. SG-0001)", "टैग नंबर (जैसे SG-0001)")} className="num pl-10 uppercase" autoFocus />
            </div>
            <Button type="submit" variant="secondary" disabled={!text.trim()}>
              {t("Find", "ढूँढें")}
            </Button>
          </form>
        </Card>

        {missing && (
          <Card className="border-danger/25 bg-danger-50 px-5 py-4 text-[14px] text-danger">
            {t("No item has the tag", "टैग")} <b className="num">{missing}</b>{t(".", " किसी आइटम पर नहीं मिला।")}
          </Card>
        )}

        {found && price && (
          <Card className="overflow-hidden animate-fade-up">
            <div className="flex gap-4 p-5">
              <ItemThumb src={found.thumbUrl} size={88} />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap gap-1.5">
                  <Badge tone="gold" className="num">
                    {found.tag}
                  </Badge>
                  {found.status === "sold" ? (
                    <Badge tone="danger">
                      {t("Sold", "बिका")} · {t("bill", "बिल")} #{found.billNo}
                    </Badge>
                  ) : (
                    <Badge tone="success">{t("In stock", "स्टॉक में")}</Badge>
                  )}
                </div>
                <div className="font-display text-[20px] font-semibold">
                  {catLabel(found.category, lang)}
                  {found.name && <span className="text-ink-2"> · {found.name}</span>}
                </div>
                <div className="num text-[13px] text-muted">
                  {t("Net", "नेट")} {grams(found.netWt)} · {purityLabel(found.purity)} · {t("Fine", "फाइन")} {grams(found.fineWt)}
                </div>
              </div>
            </div>
            <div className="border-t border-line px-5 py-3">
              {!price.fixed && (
                <>
                  <Row label={t("Silver", "चाँदी")} value={rs(price.silver)} />
                  <Row label={t("Labour", "मज़दूरी")} value={rs(price.labour)} />
                  {price.stone > 0 && <Row label={t("Stone / meena", "नग / मीना")} value={rs(price.stone)} />}
                </>
              )}
              <Row label={price.fixed ? t("Fixed price", "फिक्स कीमत") : t("Today’s price", "आज की कीमत")} value={rs(price.total)} strong />
            </div>
            <div className="flex flex-wrap gap-2 border-t border-line bg-surface-2 px-5 py-3">
              {found.status === "stock" && (
                <Button
                  onClick={() => {
                    const added = addLineToDraft(draftLineFromItem(found));
                    toast.success(added ? t(`${found.tag} added to the bill`, `${found.tag} बिल में जोड़ा`) : t("Already on the bill", "पहले से बिल में है"));
                    router.push("/billing");
                  }}
                >
                  <ReceiptText /> {t("Add to bill", "बिल में जोड़ें")}
                </Button>
              )}
              <ButtonLink href={`/goods/${found.id}`} variant="outline">
                {t("Full details", "पूरी जानकारी")}
              </ButtonLink>
            </div>
          </Card>
        )}
      </div>

      <Card className="p-4">
        <div className="mb-2 text-[13px] font-medium text-ink-2">{t("Recently scanned", "हाल में स्कैन किए")}</div>
        {history.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted">{t("Nothing yet", "अभी कुछ नहीं")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {history.map((h) => (
              <li key={h.id}>
                <Link href={`/goods/${h.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                  <ItemThumb src={h.thumbUrl} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px]">{catLabel(h.category, lang)}</div>
                    <div className="num text-[12px] text-muted">{h.tag}</div>
                  </div>
                  {h.status === "sold" && <Badge tone="danger">{t("Sold", "बिका")}</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ScannerDialog open={open} onClose={() => setOpen(false)} onDetect={lookup} />
    </div>
  );
}
