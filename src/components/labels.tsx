"use client";

import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { cn } from "./ui";
import { catLabel } from "@/lib/categories";
import { makeT, type Lang } from "@/lib/i18n";

export type LabelTemplate = "tag" | "label50" | "a4";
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
  category: string;
  name: string;
  grossWt: number;
  netWt: number;
  purity: number;
  pcs: number;
  fixedSalePrice: number | null;
};

const g3 = (n: number) => n.toFixed(3);

function Code({ value, type, className }: { value: string; type: CodeType; className?: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [qr, setQr] = useState("");

  useEffect(() => {
    if (type === "barcode" && svgRef.current) {
      try {
        JsBarcode(svgRef.current, value, {
          format: "CODE128",
          displayValue: false,
          margin: 0,
          height: 60,
          width: 2,
          background: "#ffffff",
          lineColor: "#000000",
        });
        svgRef.current.setAttribute("preserveAspectRatio", "none");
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
  return <svg ref={svgRef} className={cn("block w-full", className)} />;
}

/** one label, sized in millimetres so it prints at true size */
export function Label({
  item,
  template,
  code,
  shopName,
  showPrice,
  lang,
}: {
  item: LabelItem;
  template: LabelTemplate;
  code: CodeType;
  shopName: string;
  showPrice: boolean;
  /** the shop's print language */
  lang: Lang;
}) {
  const t = TEMPLATES[template];
  const tr = makeT(lang);
  const price = showPrice && item.fixedSalePrice ? `₹${Math.round(item.fixedSalePrice).toLocaleString("en-IN")}` : null;
  const title = `${catLabel(item.category, lang)}${item.pcs > 1 ? ` ×${item.pcs}` : ""}`;

  if (template === "tag") {
    // two printable flaps (≈30 mm each) joined by an unprinted tail
    return (
      <div className="label-box flex bg-white text-black" style={{ width: `${t.w}mm`, height: `${t.h}mm` }}>
        <div className="flex h-full items-center gap-[1mm] overflow-hidden px-[1.2mm]" style={{ width: "31mm" }}>
          {code === "qr" ? (
            <Code value={item.tag} type="qr" className="h-[10mm] w-[10mm] shrink-0" />
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col justify-center leading-[1.2]">
            {code === "barcode" && <Code value={item.tag} type="barcode" className="h-[6.2mm]" />}
            <div className="num mt-[0.6mm] truncate text-[7.2pt] font-bold tracking-tight">{item.tag}</div>
            {code === "qr" && <div className="truncate text-[6pt]">{title}</div>}
          </div>
        </div>
        <div style={{ width: "33mm" }} />
        <div className="num flex h-full flex-col justify-center overflow-hidden px-[1.2mm] text-[6.4pt] leading-[1.15]" style={{ width: "31mm" }}>
          <div className="truncate font-bold">{title}</div>
          <div className="truncate">G {g3(item.grossWt)} · N {g3(item.netWt)}</div>
          <div className="truncate">
            {item.purity}%{price ? ` · ${price}` : ""}
          </div>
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
        <span className={cn("truncate font-bold", big ? "text-[8.5pt]" : "text-[6.6pt]")}>{shopName}</span>
        <span className={cn("num shrink-0 font-bold", big ? "text-[9pt]" : "text-[7.4pt]")}>{item.tag}</span>
      </div>
      <div className="flex min-h-0 flex-1 items-center gap-[1.5mm] py-[0.8mm]">
        {code === "qr" ? (
          <Code value={item.tag} type="qr" className={big ? "h-[19mm] w-[19mm] shrink-0" : "h-[13.5mm] w-[13.5mm] shrink-0"} />
        ) : null}
        <div className={cn("num min-w-0 flex-1 leading-[1.2]", big ? "text-[8.5pt]" : "text-[6.8pt]")}>
          {code === "barcode" && <Code value={item.tag} type="barcode" className={big ? "mb-[1mm] h-[9mm]" : "mb-[0.6mm] h-[7mm]"} />}
          <div className="truncate font-bold">
            {title}
            {item.name ? <span className="font-normal"> · {item.name}</span> : null}
          </div>
          <div className="truncate">
            G {g3(item.grossWt)} · N {g3(item.netWt)} g
          </div>
          <div className="truncate">
            {tr("Purity", "टंच")} {item.purity}%{price ? ` · ${price}` : ""}
          </div>
        </div>
      </div>
    </div>
  );
}
