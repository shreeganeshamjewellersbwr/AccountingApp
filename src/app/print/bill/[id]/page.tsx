import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { LangProvider } from "@/components/lang";
import { RegistryProvider } from "@/components/registry-provider";
import { allSegments, purityOptions } from "@/lib/segments";
import { asLang } from "@/lib/i18n";
import { requireUser } from "@/server/auth";
import { getBill } from "@/server/bills";
import { loadSettings } from "@/server/settings";
import { Receipt } from "./receipt";

export const metadata: Metadata = { title: "Receipt" };

async function ReceiptData({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  const [res, settings] = await Promise.all([getBill(Number(id)), loadSettings()]);
  if (!res) notFound();
  const { bill, lines } = res;
  const paper = (["58", "80", "a5"].includes(settings.paperSize) ? settings.paperSize : "58") as "58" | "80" | "a5";
  return (
    <LangProvider lang={user.lang}>
      <RegistryProvider segments={allSegments()} purity={purityOptions()}>
      <Receipt
        bill={{
          id: bill.id,
          billNo: bill.billNo,
          billDate: bill.billDate,
          createdAt: bill.createdAt.toISOString(),
          customerName: bill.customerName,
          mobile: bill.mobile,
          itemTotal: bill.itemTotal,
          discount: bill.discount,
          payable: bill.payable,
          cash: bill.cash,
          upi: bill.upi,
          bank: bill.bank,
          due: bill.due,
          changeReturned: bill.changeReturned,
          note: bill.note,
          cancelled: bill.cancelled,
        }}
        lines={lines.map((l) => ({
          id: l.id,
          type: l.type,
          product: l.product,
          tag: l.tag,
          qty: l.qty,
          weight: l.weight,
          rate: l.rate,
          labour: l.labour,
          discount: l.discount,
          gross: l.gross,
          amount: l.amount,
        }))}
        shop={{ name: settings.shopName, address: settings.address, mobile: settings.mobile, footer: settings.footer }}
        paper={paper}
        printLang={asLang(settings.printLang)}
        auto={sp.auto === "1"}
      />
      </RegistryProvider>
    </LangProvider>
  );
}

export default function ReceiptPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted">Preparing receipt…</div>}>
      <ReceiptData {...props} />
    </Suspense>
  );
}
