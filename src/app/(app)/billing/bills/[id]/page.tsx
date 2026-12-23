import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge, Card, Row, cn } from "@/components/ui";
import { billTypeLabel, labourPerGram, rupee } from "@/lib/billing";
import { productLabel } from "@/lib/products";
import { fmtBillDate, fmtDateTime, rs } from "@/lib/format";
import { makeT } from "@/lib/i18n";
import { requireUser } from "@/server/auth";
import { getBill } from "@/server/bills";
import { BillActions } from "./bill-actions";

export const metadata: Metadata = { title: "Bill" };

const g3 = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 3 });

export default async function BillPage({ params }: PageProps<"/billing/bills/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const res = await getBill(Number(id));
  if (!res) notFound();
  const { bill, lines } = res;
  const t = makeT(user.lang);
  const lang = user.lang;
  const weight = lines.reduce((s, l) => s + l.qty * l.weight, 0);
  const pieces = lines.reduce((s, l) => s + l.qty, 0);

  return (
    <>
      <Link href="/billing/bills" className="mb-3 inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {t("All bills", "सभी बिल")}
      </Link>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 animate-fade-up">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            {bill.cancelled && <Badge tone="danger">{t("Cancelled", "रद्द")}</Badge>}
            {!bill.cancelled && bill.due > 0 && (
              <Badge tone="warn">
                {t("Due", "बाकी")} {rs(bill.due)}
              </Badge>
            )}
            {!bill.cancelled && bill.due === 0 && <Badge tone="success">{t("Paid", "भुगतान पूरा")}</Badge>}
          </div>
          <h1 className={cn("font-display text-[30px] font-semibold", bill.cancelled && "line-through decoration-danger/60")}>
            {t("Bill No.", "बिल नं.")} {bill.billNo}
          </h1>
          <p className="text-[14.5px] text-ink-2">
            {fmtBillDate(bill.billDate, bill.createdAt)}
            {bill.createdBy ? ` · ${bill.createdBy}` : ""}
            {bill.cancelledAt ? ` · ${t("cancelled", "रद्द")} ${fmtDateTime(bill.cancelledAt)}` : ""}
          </p>
        </div>
        <BillActions billId={bill.id} billNo={bill.billNo} isOwner={user.isOwner} cancelled={bill.cancelled} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <Card className={cn("overflow-hidden", bill.cancelled && "opacity-70")}>
          <div className="grid gap-x-6 gap-y-1 border-b border-line px-5 py-4 sm:grid-cols-2">
            <div>
              <div className="text-[13px] text-muted">{t("Customer name", "ग्राहक का नाम")}</div>
              <div className="text-[16.5px] font-medium">{bill.customerName || "—"}</div>
            </div>
            <div>
              <div className="text-[13px] text-muted">{t("Mobile no.", "मोबाइल नं.")}</div>
              <div className="num text-[16.5px] font-medium">{bill.mobile || "—"}</div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="num w-full min-w-[720px] text-[14.5px]">
              <thead>
                <tr className="border-b border-line bg-surface-2 text-left text-[12.5px] text-muted">
                  <th className="px-4 py-2.5 font-medium">#</th>
                  <th className="px-3 py-2.5 font-medium">{t("Product", "प्रोडक्ट")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("Qty", "मात्रा")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("Weight / pc", "वज़न / पीस")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("Rate @", "भाव @")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("Labour", "मज़दूरी")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("Discount", "छूट")}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t("Amount", "रकम")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {lines.map((l, i) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-muted">{i + 1}</td>
                    <td className="px-3 py-3">
                      <div className="font-sans font-medium">{productLabel(l.product, lang)}</div>
                      <div className="text-[12.5px] text-muted">
                        {billTypeLabel(l.type, lang)}
                        {l.tag ? ` · ${l.tag}` : ""}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right">{l.qty}</td>
                    <td className="px-3 py-3 text-right">{g3(l.weight)} g</td>
                    <td className="px-3 py-3 text-right">₹{l.rate.toLocaleString("en-IN")}/g</td>
                    <td className="px-3 py-3 text-right">{labourPerGram(l.type) && isPerGram(l) ? `₹${l.labour.toLocaleString("en-IN")}/g` : rs(l.labour)}</td>
                    <td className="px-3 py-3 text-right">{l.discount ? `−${rs(l.discount)}` : "—"}</td>
                    <td className="px-4 py-3 text-right text-[15.5px] font-semibold">{rs(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {bill.note && (
            <p className="border-t border-line px-5 py-3 text-[14.5px] text-ink-2">
              <span className="text-muted">{t("Note", "नोट")}:</span> {bill.note}
            </p>
          )}
        </Card>

        <Card className="px-5 py-3">
          <Row label={t(`Products (${pieces} pc · ${g3(weight)} g)`, `प्रोडक्ट (${pieces} पीस · ${g3(weight)} g)`)} value={rs(bill.itemTotal)} />
          {bill.discount > 0 && <Row label={t("Discount", "छूट")} value={`−${rs(bill.discount)}`} />}
          <Row label={t("Final amount", "कुल रकम")} value={rs(bill.payable)} strong />
          <div className="my-2 h-px bg-line" />
          <Row label={t("Cash", "नकद")} value={rs(bill.cash)} muted={!bill.cash} />
          <Row label="UPI" value={rs(bill.upi)} muted={!bill.upi} />
          <Row label={t("Bank", "बैंक")} value={rs(bill.bank)} muted={!bill.bank} />
          {bill.changeReturned > 0 && <Row label={t("Change returned", "वापस किए")} value={rs(bill.changeReturned)} />}
          <Row
            label={t("Balance due", "बाकी")}
            value={<span className={bill.due > 0 ? "text-warn" : undefined}>{rs(bill.due)}</span>}
            strong={bill.due > 0}
          />
        </Card>
      </div>
    </>
  );
}

/** 92.5 lines saved before labour became per gram (Dec 2026) kept labour per piece */
function isPerGram(l: { qty: number; weight: number; rate: number; labour: number; gross: number }) {
  return rupee(l.qty * l.weight * (l.rate + l.labour)) === l.gross;
}
