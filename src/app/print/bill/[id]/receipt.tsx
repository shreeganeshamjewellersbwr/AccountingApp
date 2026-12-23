"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Printer } from "lucide-react";
import { useT } from "@/components/lang";
import { Button, ButtonLink } from "@/components/ui";
import { billTypeLabel, labourPerGram, rupee } from "@/lib/billing";
import { productLabel } from "@/lib/products";
import { fmtBillDate } from "@/lib/format";
import { makeT, type Lang } from "@/lib/i18n";

type Bill = {
  id: number;
  billNo: number;
  billDate: string;
  createdAt: string;
  customerName: string;
  mobile: string;
  itemTotal: number;
  discount: number;
  payable: number;
  cash: number;
  upi: number;
  bank: number;
  due: number;
  changeReturned: number;
  note: string;
  cancelled: boolean;
};
type Line = {
  id: number;
  type: string;
  product: string;
  tag: string;
  qty: number;
  weight: number;
  rate: number;
  labour: number;
  discount: number;
  gross: number;
  amount: number;
};

const PAPER = {
  "58": { page: "@page { size: 58mm auto; margin: 0 }", width: "48mm", font: "10.5px" },
  "80": { page: "@page { size: 80mm auto; margin: 0 }", width: "72mm", font: "12px" },
  a5: { page: "@page { size: A5; margin: 10mm }", width: "128mm", font: "13px" },
} as const;

const g3 = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 3 });
const money = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function Receipt({
  bill,
  lines,
  shop,
  paper,
  printLang,
  auto,
}: {
  bill: Bill;
  lines: Line[];
  shop: { name: string; address: string; mobile: string; footer: string };
  paper: keyof typeof PAPER;
  printLang: Lang;
  /** open the print dialog by itself (right after the bill is saved) */
  auto: boolean;
}) {
  const tr = useT();
  const t = makeT(printLang);
  const p = PAPER[paper];
  const pieces = lines.reduce((s, l) => s + l.qty, 0);
  const weight = lines.reduce((s, l) => s + l.qty * l.weight, 0);

  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `${p.page}
      @media print {
        html, body { background: #fff !important; margin: 0 !important; height: auto !important; min-height: 0 !important; }
        .receipt-page { min-height: 0 !important; background: #fff !important; }
        .receipt-wrap { padding: 0 !important; }
        .receipt { box-shadow: none !important; outline: none !important; margin: 0 !important; }
      }`;
    document.head.appendChild(style);
    const timer = auto ? setTimeout(() => window.print(), 500) : undefined;
    return () => {
      clearTimeout(timer);
      style.remove();
    };
  }, [p.page, auto]);

  const row = (label: React.ReactNode, value: React.ReactNode, strong = false) => (
    <div className={`flex justify-between gap-2 ${strong ? "text-[1.15em] font-black" : ""}`}>
      <span>{label}</span>
      <span className="text-right whitespace-nowrap">{value}</span>
    </div>
  );

  return (
    <div className="receipt-page min-h-dvh bg-canvas">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <Link href={`/billing/bills/${bill.id}`} className="inline-flex items-center gap-1.5 text-[14px] text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" /> {tr(`Bill #${bill.billNo}`, `बिल #${bill.billNo}`)}
        </Link>
        <div className="flex gap-2">
          <ButtonLink href="/billing" variant="outline">
            <Plus /> {tr("New bill", "नया बिल")}
          </ButtonLink>
          <Button onClick={() => window.print()}>
            <Printer /> {tr("Print receipt", "रसीद प्रिंट करें")}
          </Button>
        </div>
      </div>

      <div className="receipt-wrap flex justify-center p-6">
        <div
          className="receipt bg-white text-black shadow-[0_4px_14px_-6px_rgb(0_0_0/0.35)] ring-1 ring-black/10 print:ring-0"
          style={{ width: p.width, fontSize: p.font, lineHeight: 1.35, padding: paper === "a5" ? 0 : "3mm 0", boxSizing: "content-box", paddingInline: paper === "a5" ? 0 : "2mm" }}
        >
          <div className="text-center">
            <div className="text-[1.35em] leading-tight font-black">{shop.name}</div>
            {shop.address && <div>{shop.address}</div>}
            {shop.mobile && <div>{t("Mob", "मो.")} {shop.mobile}</div>}
          </div>
          <Dash />
          <div className="flex justify-between gap-2 font-bold">
            <span>
              {t("Bill No.", "बिल नं.")} {bill.billNo}
            </span>
            <span className="font-normal">{fmtBillDate(bill.billDate, bill.createdAt)}</span>
          </div>
          {bill.cancelled && <div className="text-center font-black">*** {t("CANCELLED", "रद्द")} ***</div>}
          {(bill.customerName || bill.mobile) && (
            <div>
              {bill.customerName}
              {bill.customerName && bill.mobile ? " · " : ""}
              {bill.mobile}
            </div>
          )}
          <Dash />
          {lines.map((l, i) => {
            const perGram = labourPerGram(l.type) && rupee(l.qty * l.weight * (l.rate + l.labour)) === l.gross;
            return (
              <div key={l.id} className="mb-1">
                <div className="flex justify-between gap-2 font-bold">
                  <span>
                    {i + 1}. {productLabel(l.product, printLang)}
                    {l.type !== "925" ? ` (${billTypeLabel(l.type, printLang)})` : ""}
                  </span>
                  <span className="whitespace-nowrap">{money(l.amount)}</span>
                </div>
                <div className="pl-[1.2em]">
                  {l.weight <= 0
                    ? `${l.qty} × ${money(l.labour)}`
                    : `${l.qty > 1 ? `${l.qty} × ` : ""}${g3(l.weight)} g @ ₹${l.rate.toLocaleString("en-IN")}/g` +
                      (l.labour ? ` + ${perGram ? `₹${l.labour}/g` : money(l.labour)}` : "")}
                  {l.tag ? ` · ${l.tag}` : ""}
                  {l.discount ? ` · ${t("disc", "छूट")} −${money(l.discount)}` : ""}
                </div>
              </div>
            );
          })}
          <Dash />
          {row(t(`Items (${pieces} pc · ${g3(weight)} g)`, `सामान (${pieces} पीस · ${g3(weight)} g)`), money(bill.itemTotal))}
          {bill.discount > 0 && row(t("Discount", "छूट"), `−${money(bill.discount)}`)}
          {row(t("TOTAL", "कुल"), money(bill.payable), true)}
          <Dash />
          {bill.cash > 0 && row(t("Cash", "नकद"), money(bill.cash))}
          {bill.upi > 0 && row("UPI", money(bill.upi))}
          {bill.bank > 0 && row(t("Bank", "बैंक"), money(bill.bank))}
          {bill.changeReturned > 0 && row(t("Change returned", "वापस"), money(bill.changeReturned))}
          {bill.due > 0 && row(t("Balance due", "बाकी"), money(bill.due), true)}
          {bill.due <= 0 && !bill.cancelled && <div className="text-center font-bold">{t("PAID", "भुगतान पूरा")}</div>}
          {bill.note && <div className="mt-1">{bill.note}</div>}
          {shop.footer && (
            <>
              <Dash />
              <div className="text-center font-bold">{shop.footer}</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Dash() {
  return <div className="my-1 border-t border-dashed border-black" />;
}
