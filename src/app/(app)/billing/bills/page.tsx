import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ReceiptText } from "lucide-react";
import { SubNav } from "@/components/client-ui";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, cn } from "@/components/ui";
import { fmtBillDate, rs } from "@/lib/format";
import { listBills } from "@/server/bills";
import { getT } from "@/server/i18n";
import { supplierNames } from "@/server/items";
import { billsHref, readBillFilters } from "./bill-filters";
import { BillsFilterBar } from "./filter-bar";
import { BILLING_NAV } from "../nav";

export const metadata: Metadata = { title: "All bills" };

export default async function BillsPage({ searchParams }: PageProps<"/billing/bills">) {
  const sp = await searchParams;
  const f = readBillFilters(sp);
  const limit = Math.min(Number(sp.limit) || 50, 1000);
  const [{ rows, hasMore }, suppliers, t] = await Promise.all([listBills({ ...f, limit }), supplierNames(), getT()]);

  return (
    <>
      <PageHeader
        eyebrow={t("Billing", "बिलिंग")}
        title={t("All bills", "सभी बिल")}
        subtitle={t("Search by bill number, customer or mobile", "बिल नंबर, ग्राहक या मोबाइल से खोजें")}
      />
      <SubNav items={BILLING_NAV} />

      <BillsFilterBar filters={f} suppliers={suppliers} />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ReceiptText />}
            title={f.q || f.from || f.to || f.supplier ? t("No bills found", "कोई बिल नहीं मिला") : t("No bills yet", "अभी कोई बिल नहीं बना")}
            text={
              f.q || f.from || f.to || f.supplier
                ? t("Try other dates, supplier or name.", "तारीख, सप्लायर या नाम बदलकर देखें।")
                : t("Bills appear here as soon as you make one.", "नया बिल बनाते ही यहाँ दिखेगा।")
            }
            action={<ButtonLink href="/billing">{t("New bill", "नया बिल")}</ButtonLink>}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {rows.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/billing/bills/${b.id}`}
                  className={cn("group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 sm:px-5", b.cancelled && "opacity-60")}
                >
                  <span className="num flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-surface-2 leading-none">
                    <span className="text-[10px] text-muted">{t("Bill", "बिल")}</span>
                    <span className="mt-0.5 text-[15px] font-semibold">#{b.billNo}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={cn("truncate text-[15px] font-medium", b.cancelled && "line-through")}>
                        {b.customerName || (b.mobile ? b.mobile : t("Customer", "ग्राहक"))}
                      </span>
                      {b.cancelled && <Badge tone="danger">{t("Cancelled", "रद्द")}</Badge>}
                      {!b.cancelled && b.due > 0 && (
                        <Badge tone="warn">
                          {t("Credit", "उधार")} {rs(b.due)}
                        </Badge>
                      )}
                    </div>
                    <div className="num text-[12.5px] text-muted">
                      {fmtBillDate(b.billDate, b.createdAt)} · {b.lineCount} {t(b.lineCount === 1 ? "item" : "items", "आइटम")}
                      {b.mobile && b.customerName ? ` · ${b.mobile}` : ""}
                    </div>
                  </div>
                  <span className={cn("num text-[16px] font-semibold", b.cancelled && "line-through")}>{rs(b.payable)}</span>
                  <ChevronRight className="size-4 text-line-strong group-hover:text-muted" />
                </Link>
              </li>
            ))}
          </ul>
          {hasMore && (
            <div className="border-t border-line p-3 text-center">
              <ButtonLink
                href={billsHref(f, { limit: String(limit + 50) })}
                variant="ghost"
                size="sm"
                scroll={false}
              >
                {t("Show more", "और दिखाएँ")}
              </ButtonLink>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
