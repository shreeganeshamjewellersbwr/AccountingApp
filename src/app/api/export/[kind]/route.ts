import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { billLines, bills, items, payments } from "@/db/schema";
import { toCsv } from "@/lib/csv";
import { billTypeLabel } from "@/lib/billing";
import { isYmd, todayIST } from "@/lib/dates";
import { whereFor } from "@/server/items";
import { getCurrentUser } from "@/server/auth";

/** CSV export (owner only): stock, bills, lines, payments. Also the migration path for data. */
export async function GET(req: Request, ctx: RouteContext<"/api/export/[kind]">) {
  const user = await getCurrentUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  if (!user.isOwner) return new Response("owner only", { status: 403 });

  const { kind } = await ctx.params;
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const db = await getDb();
  let csv = "";

  if (kind === "stock") {
    const rows = await db.select().from(items).where(whereFor({ from: isYmd(from) ? from : "", to: isYmd(to) ? to : "" })).orderBy(asc(items.id));
    csv = toCsv(
      [
        "id", "tag", "segment", "type", "category", "name", "pcs", "size", "gross_wt", "less_wt", "net_wt", "supplier_net_wt", "purity", "fine_wt",
        "labour_type", "labour", "stone_charge", "supplier", "purchase_date", "purchase_bill_no", "purchase_rate_kg",
        "purchase_labour_g", "purchase_price", "fixed_sale_price", "note", "status", "sold_wt", "sold_pcs", "bill_no", "sold_at", "photo_url", "created_at",
      ],
      rows.map((r) => [
        r.id, r.tag, billTypeLabel(r.type, "en"), r.type, r.category, r.name, r.pcs, r.size, r.grossWt, r.lessWt, r.netWt, r.supplierNetWt, r.purity, r.fineWt,
        r.labourType, r.labour, r.stoneCharge, r.supplier, r.purchaseDate, r.purchaseBillNo, r.purchaseRateKg,
        r.purchaseLabourG, r.purchasePrice, r.fixedSalePrice, r.note, r.status, r.soldWt, r.soldPcs, r.billNo, r.soldAt, r.photoUrl, r.createdAt,
      ]),
    );
  } else if (kind === "bills" || kind === "lines") {
    const conds = [];
    if (isYmd(from)) conds.push(gte(bills.billDate, from));
    if (isYmd(to)) conds.push(lte(bills.billDate, to));
    const where = conds.length ? and(...conds) : undefined;
    if (kind === "bills") {
      const rows = await db.select().from(bills).where(where).orderBy(asc(bills.billNo));
      csv = toCsv(
        ["bill_no", "bill_date", "customer_name", "mobile", "item_total", "discount", "payable", "cash", "upi", "bank", "due", "change_returned", "note", "cancelled", "created_by", "created_at"],
        rows.map((b) => [b.billNo, b.billDate, b.customerName, b.mobile, b.itemTotal, b.discount, b.payable, b.cash, b.upi, b.bank, b.due, b.changeReturned, b.note, b.cancelled, b.createdBy, b.createdAt]),
      );
    } else {
      const rows = await db
        .select({ b: bills, l: billLines })
        .from(billLines)
        .innerJoin(bills, eq(bills.id, billLines.billId))
        .where(where)
        .orderBy(asc(bills.billNo), asc(billLines.id));
      csv = toCsv(
        ["bill_no", "bill_date", "cancelled", "segment", "type", "product", "qty", "weight_per_piece_g", "rate_per_g", "labour_or_making", "gross", "discount", "amount", "tag", "cost"],
        rows.map(({ b, l }) => [b.billNo, b.billDate, b.cancelled, billTypeLabel(l.type, "en"), l.type, l.product, l.qty, l.weight, l.rate, l.labour, l.gross, l.discount, l.amount, l.tag, l.cost]),
      );
    }
  } else if (kind === "payments") {
    const rows = await db
      .select()
      .from(payments)
      .where(and(isYmd(from) ? gte(payments.payDate, from) : undefined, isYmd(to) ? lte(payments.payDate, to) : undefined))
      .orderBy(asc(payments.id));
    csv = toCsv(
      ["id", "pay_date", "customer_name", "mobile", "amount", "mode", "note", "created_by", "created_at"],
      rows.map((p) => [p.id, p.payDate, p.customerName, p.mobile, p.amount, p.mode, p.note, p.createdBy, p.createdAt]),
    );
  } else {
    return new Response("unknown export", { status: 404 });
  }

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ganesham-${kind}-${todayIST()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
