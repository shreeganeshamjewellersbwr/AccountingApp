"use client";

import { purityLabel } from "@/lib/calc";
import { isMrpItem } from "@/lib/billing";
import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { cn } from "./ui";
import { billTypeLabel } from "@/lib/billing";
import { productLabel } from "@/lib/products";
import type { LabelField } from "@/lib/label-fields";
import { makeT, type Lang } from "@/lib/i18n";
import { barcodeValue, MODULE_MM } from "@/lib/barcode";
import { encodeDigits, prOnTag } from "@/lib/price-code";
import { hasBarcode } from "@/lib/segments";

import type { LabelTemplate } from "@/lib/label-fields";
export type { LabelTemplate };
export type CodeType = "barcode" | "qr";

export const TEMPLATES: Record<
  LabelTemplate,
  {
    name: { en: string; hi: string };
    size: { en: string; hi: string };
    hint: { en: string; hi: string };
    page: string;
    w: number;
    h: number;
  }
> = {
  tag2: {
    name: { en: "Two-sided folding tag (front + back)", hi: "दो तरफ़ा मोड़ने वाला टैग (आगे + पीछे)" },
    size: { en: "91 × 15 mm, with tail", hi: "91 × 15 mm, पूँछ वाला" },
    hint: {
      en: "Front: barcode, logo, party, MR · Back: item, purity, Sil+, net weight · Tail left blank",
      hi: "आगे: बारकोड, लोगो, पार्टी, MR · पीछे: आइटम, टंच, Sil+, नेट वज़न · पूँछ खाली",
    },
    // 91 mm: the printer’s widest print; the tag’s text only uses the first 68 mm
    // measured on the shop's tag (2026-12-23): 15 mm wide, body 70 mm (fold at 35), tail 32 mm
    page: "@page { size: 91mm 15mm; margin: 0 }",
    w: 91,
    h: 15,
  },
  tag: {
    name: { en: "Jewellery tag (dumbbell)", hi: "ज्वेलरी टैग (डम्बल)" },
    size: { en: "95 × 12 mm", hi: "95 × 12 mm" },
    hint: { en: "Two-flap tail tag — label printer", hi: "दो फ्लैप वाला पूँछ टैग — लेबल प्रिंटर" },
    page: "@page { size: 95mm 12mm; margin: 0 }",
    w: 95,
    h: 12,
  },
  label50: {
    name: { en: "Thermal label", hi: "थर्मल लेबल" },
    size: { en: "50 × 25 mm", hi: "50 × 25 mm" },
    hint: { en: "Direct thermal / barcode label printer", hi: "डायरेक्ट थर्मल / बारकोड लेबल प्रिंटर" },
    page: "@page { size: 50mm 25mm; margin: 0 }",
    w: 50,
    h: 25,
  },
  a4: {
    name: { en: "A4 sticker sheet", hi: "A4 स्टिकर शीट" },
    size: { en: "3 × 8 = 24 labels", hi: "3 × 8 = 24 लेबल" },
    hint: { en: "70 × 37 mm stickers, any printer", hi: "70 × 37 mm स्टिकर, साधारण प्रिंटर" },
    page: "@page { size: A4; margin: 8.5mm 0 }",
    w: 70,
    h: 37,
  },
};

export type LabelItem = {
  id: number;
  tag: string;
  type: string;
  category: string;
  name: string;
  grossWt: number;
  netWt: number;
  purity: number;
  /** printed in brackets after the purity */
  secretCode: string;
  pcs: number;
  labourType: string;
  labour: number;
  fixedSalePrice: number | null;
  supplier: string;
  /** owner only: null for staff */
  purchaseRateKg: number | null;
  purchaseLabourG: number | null;
  /** owner only: total cost of the entry */
  purchasePrice?: number | null;
};

const inr = (n: number) => Math.round(n).toLocaleString("en-IN");

/** the label's title and its detail bits, from the chosen fields */
function labelText(item: LabelItem, fields: LabelField[], lang: "en" | "hi", priceCode = "") {
  const on = new Set(fields);
  const tr = makeT(lang);
  const title = [
    on.has("type") ? billTypeLabel(item.type, lang) : "",
    on.has("item") ? productLabel(item.category, lang) : "",
    on.has("design") ? item.name : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const bits: string[] = [];
  if (on.has("weight")) bits.push(`N ${g3(item.netWt)}g`);
  if (on.has("gross")) bits.push(`G ${g3(item.grossWt)}g`);
  if (on.has("pcs") && item.pcs > 1) bits.push(`${item.pcs} ${tr("pcs", "पीस")}`);
  if (on.has("purity")) bits.push(purityOnTag(item));
  if (on.has("labour") && item.labour > 0) bits.push(`${tr("L", "म")} ₹${item.labour}${item.labourType === "fixed" ? "" : "/g"}`);
  if (on.has("price") && item.fixedSalePrice) bits.push(`₹${inr(item.fixedSalePrice)}`);
  if (on.has("supplier") && item.supplier) bits.push(item.supplier);
  if (on.has("prate") && item.purchaseRateKg) bits.push(`${tr("MR", "खभा")} ${prOnTag(item.purchaseRateKg, priceCode)}`);
  if (on.has("plabour") && item.purchaseLabourG != null) bits.push(`${tr("PL", "खम")} ${item.purchaseLabourG}`);
  return { title, bits };
}

const g3 = (n: number) => n.toFixed(3);

/** "60-70 (K5)": the purity, then the shop's secret code when there is one */
const purityOnTag = (item: LabelItem) => `${purityLabel(item.purity)}${item.secretCode ? ` (${item.secretCode})` : ""}`;

function Code({ value, type, className, moduleMm = MODULE_MM }: { value: string; type: CodeType; className?: string; moduleMm?: number }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [qr, setQr] = useState("");
  const [modules, setModules] = useState(0);

  useEffect(() => {
    if (type === "barcode" && svgRef.current) {
      try {
        JsBarcode(svgRef.current, barcodeValue(value), {
          format: "CODE128",
          displayValue: false,
          margin: 0,
          height: 60,
          width: 2,
          background: "#ffffff",
          lineColor: "#000000",
        });
        svgRef.current.setAttribute("preserveAspectRatio", "none");
        // drawn 2 units per bar module, no margin
        setModules(parseFloat(svgRef.current.getAttribute("width") ?? "") / 2 || 0);
      } catch {
        /* invalid characters */
      }
    }
    if (type === "qr") {
      QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M" })
        .then(setQr)
        .catch(() => setQr(""));
    }
  }, [value, type]);

  if (type === "qr") {
    return <span className={cn("block aspect-square [&>svg]:size-full", className)} dangerouslySetInnerHTML={{ __html: qr }} />;
  }
  // every bar a whole number of printer dots, with a clear gap (quiet zone) on both sides
  return (
    <svg
      ref={svgRef}
      className={cn("block max-w-full shrink-0", className)}
      style={modules ? { width: `${modules * moduleMm}mm`, marginInline: `${Math.min(10 * moduleMm, 2.5)}mm` } : { width: "100%" }}
    />
  );
}

/** one label, sized in millimetres so it prints at true size */
export function Label({
  item,
  template,
  code,
  shopName,
  fields,
  lang,
  priceCode = "",
}: {
  item: LabelItem;
  template: LabelTemplate;
  code: CodeType;
  shopName: string;
  fields: LabelField[];
  /** the shop's print language */
  lang: Lang;
  /** secret letters for the purchase rate (owner only) */
  priceCode?: string;
}) {
  const t = TEMPLATES[template];
  const { title, bits } = labelText(item, fields, lang, priceCode);
  const showShop = fields.includes("shop");
  // some segments (Zewar) carry no barcode / QR on their tags
  const withCode = hasBarcode(item.type);

  if (template === "tag2") {
    // fixed layout: the front flap stays with the shop, the back flap is what the customer reads.
    // Bold (700), not heavier: thick strokes spread on the thermal print (approved on paper, Dec 2026).
    const tr = makeT(lang);
    // silver rate + labour, written the shop's way: "Sil+ 25"
    const labour = `Sil+ ${item.labour}`;
    // MRP goods: price per piece instead of purity / labour / weight
    const isMrp = isMrpItem(item);
    const perPc = (v: number | null | undefined) => (v != null && v > 0 ? Math.round(v / Math.max(1, item.pcs)) : null);
    const mrp = perPc(item.fixedSalePrice);
    const mrpCost = perPc(item.purchasePrice);
    const pr = isMrp
      ? mrpCost != null
        ? `MR ${encodeDigits(String(mrpCost), priceCode)}`
        : ""
      : item.purchaseRateKg
        ? `MR ${prOnTag(item.purchaseRateKg, priceCode)}`
        : "";
    const front = [item.supplier, pr].filter(Boolean).join(" · ");
    return (
      // measured on the shop's tag: it folds at ≈33 mm and the thin tail starts at ≈68 mm.
      // The first 2 mm don't reach the printer, so each flap's text sits centred inside its flap.
      // The page is exactly one 15 mm tag; the printer finds each tag by its gap.
      <div className="label-box flex bg-white text-black" style={{ width: `${t.w}mm`, height: `${t.h}mm` }}>
        {/* front flap */}
        <div className="flex h-full flex-col items-center justify-center overflow-hidden leading-[1.15]" style={{ marginLeft: "2.5mm", width: "29.5mm" }}>
          <div className="flex items-center gap-[0.6mm]">
            <div className="flex flex-col items-center">
              {withCode && <Code value={item.tag} type={code} className={code === "qr" ? "h-[8mm] w-[8mm] shrink-0" : "h-[7mm]"} />}
              <div className={cn("num font-bold tracking-tight", withCode ? "mt-[0.3mm] text-[8.5pt]" : "text-[12pt]")}>{item.tag}</div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sgj-mark-print.png" alt="" className="h-[9.5mm] w-auto shrink-0 object-contain" />
          </div>
          <div className="num max-w-full truncate text-[7pt] font-bold tracking-tight">{front || "\u00a0"}</div>
        </div>
        {/* fold */}
        <div className="shrink-0" style={{ width: "3mm" }} />
        {/* back flap */}
        <div className="flex h-full items-center justify-center overflow-hidden" style={{ width: "33mm" }}>
          <div className="num max-w-full text-[8.5pt] font-bold leading-[1.1]">
            <div className="truncate text-[9.5pt] font-bold">{productLabel(item.category, lang)}</div>
            {isMrp ? (
              <div className="truncate text-[10pt] font-bold">MRP ₹{mrp != null ? inr(mrp) : "—"}</div>
            ) : (
              <>
                <div className="truncate">
                  {purityLabel(item.purity)}
                  {/* the secret code: 60% of the purity's size */}
                  {item.secretCode && <span className="text-[0.6em]">{` (${item.secretCode})`}</span>}
                </div>
                <div className="truncate">{labour}</div>
                <div className="truncate">
                  {tr("Net", "नेट")} {g3(item.netWt)} g
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (template === "tag") {
    // two printable flaps (≈30 mm each) joined by an unprinted tail
    return (
      <div className="label-box flex bg-white text-black" style={{ width: `${t.w}mm`, height: `${t.h}mm` }}>
        <div className="flex h-full items-center gap-[1mm] overflow-hidden px-[1.2mm]" style={{ width: "31mm" }}>
          {code === "qr" && withCode ? (
            <Code value={item.tag} type="qr" className="h-[10mm] w-[10mm] shrink-0" />
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col justify-center leading-[1.2]">
            {code === "barcode" && withCode && <Code value={item.tag} type="barcode" moduleMm={0.375} className="h-[6.2mm]" />}
            <div className="num mt-[0.6mm] truncate text-[7.2pt] font-bold tracking-tight">{item.tag}</div>
            {code === "qr" && title && <div className="truncate text-[6pt]">{title}</div>}
          </div>
        </div>
        <div style={{ width: "33mm" }} />
        <div className="num flex h-full flex-col justify-center overflow-hidden px-[1.2mm] text-[6.2pt] leading-[1.15]" style={{ width: "31mm" }}>
          {title && <div className="truncate font-bold">{title}</div>}
          <div className="line-clamp-2 break-words">{bits.join(" · ")}</div>
        </div>
      </div>
    );
  }

  const big = template === "a4";
  return (
    <div
      className="label-box flex flex-col overflow-hidden bg-white text-black"
      style={{ width: `${t.w}mm`, height: `${t.h}mm`, padding: big ? "2.6mm 3.2mm" : "1.4mm 2mm" }}
    >
      <div className="flex items-baseline justify-between gap-1 leading-[1.3]">
        <span className={cn("truncate font-bold", big ? "text-[8.5pt]" : "text-[6.6pt]")}>{showShop ? shopName : ""}</span>
        <span className={cn("num shrink-0 font-bold", big ? "text-[9pt]" : "text-[7.4pt]")}>{item.tag}</span>
      </div>
      <div className="flex min-h-0 flex-1 items-center gap-[1.5mm] py-[0.8mm]">
        {code === "qr" && withCode ? (
          <Code value={item.tag} type="qr" className={big ? "h-[19mm] w-[19mm] shrink-0" : "h-[13.5mm] w-[13.5mm] shrink-0"} />
        ) : null}
        <div className={cn("num min-w-0 flex-1 leading-[1.2]", big ? "text-[8.5pt]" : "text-[6.8pt]")}>
          {code === "barcode" && withCode && <Code value={item.tag} type="barcode" moduleMm={0.375} className={big ? "mb-[1mm] h-[9mm]" : "mb-[0.6mm] h-[7mm]"} />}
          {title && <div className="truncate font-bold">{title}</div>}
          <div className={cn("break-words", big ? "line-clamp-3" : "line-clamp-2")}>{bits.join(" · ")}</div>
        </div>
      </div>
    </div>
  );
}
