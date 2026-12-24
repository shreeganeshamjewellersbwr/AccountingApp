import "server-only";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { billLines, bills, items, payments, rates } from "@/db/schema";
import { whereFor } from "./items";
import { requireOwner, requireUser } from "./auth";

const f8 = (x: ReturnType<typeof sql>) => sql<number>`coalesce(${x},0)::float8`;

/** IST calendar day an item was bought: its purchase date, else the day it was entered */
const boughtOn = sql`coalesce(${items.purchaseDate}, (${items.createdAt} at time zone 'Asia/Kolkata')::date)`;

/** sales, payments and purchases for a date range (inclusive, IST dates) */
export async function salesSummary(from: string, to: string) {
  const user = await requireUser();
  const db = await getDb();
  const live = and(eq(bills.cancelled, false), gte(bills.billDate, from), lte(bills.billDate, to));

  const [[b], [lines], byType, [pay], [bought]] = await Promise.all([
    db
      .select({
        count: sql<number>`count(*)::int`,
        itemTotal: f8(sql`sum(${bills.itemTotal})`),
        discount: f8(sql`sum(${bills.discount})`),
        payable: f8(sql`sum(${bills.payable})`),
        cash: f8(sql`sum(${bills.cash} - ${bills.changeReturned})`),
        upi: f8(sql`sum(${bills.upi})`),
        bank: f8(sql`sum(${bills.bank})`),
        due: f8(sql`sum(${bills.due})`),
      })
      .from(bills)
      .where(live),
    db
      .select({
        count: sql<number>`count(*)::int`,
        pieces: sql<number>`coalesce(sum(${billLines.qty}),0)::int`,
        weight: f8(sql`sum(${billLines.qty} * ${billLines.weight})`),
      })
      .from(billLines)
      .innerJoin(bills, eq(bills.id, billLines.billId))
      .where(live),
    db
      .select({
        type: billLines.type,
        pieces: sql<number>`coalesce(sum(${billLines.qty}),0)::int`,
        weight: f8(sql`sum(${billLines.qty} * ${billLines.weight})`),
        amount: f8(sql`sum(${billLines.amount})`),
      })
      .from(billLines)
      .innerJoin(bills, eq(bills.id, billLines.billId))
      .where(live)
      .groupBy(billLines.type)
      .orderBy(desc(sql`sum(${billLines.amount})`)),
    db
      .select({
        count: sql<number>`count(*)::int`,
        cash: f8(sql`sum(${payments.amount}) filter (where ${payments.mode} = 'cash')`),
        upi: f8(sql`sum(${payments.amount}) filter (where ${payments.mode} = 'upi')`),
        bank: f8(sql`sum(${payments.amount}) filter (where ${payments.mode} = 'bank')`),
      })
      .from(payments)
      .where(and(gte(payments.payDate, from), lte(payments.payDate, to))),
    db
      .select({
        count: sql<number>`count(*)::int`,
        pieces: sql<number>`coalesce(sum(${items.pcs}),0)::int`,
        weight: f8(sql`sum(${items.netWt})`),
        cost: f8(sql`sum(${items.purchasePrice})`),
        missingCost: sql<number>`count(*) filter (where ${items.purchasePrice} is null)::int`,
      })
      .from(items)
      .where(and(sql`${boughtOn} >= ${from}::date`, sql`${boughtOn} <= ${to}::date`)),
  ]);

  return {
    bills: b,
    lines,
    byType,
    payments: pay,
    /** stock bought in the range (purchase cost is owner-only) */
    purchases: user.isOwner ? bought : { ...bought, cost: 0, missingCost: 0 },
  };
}

/** one row per day in the range: sales from bills, purchases from stock entries */
export async function dailySales(from: string, to: string) {
  const user = await requireUser();
  const db = await getDb();
  const live = and(eq(bills.cancelled, false), gte(bills.billDate, from), lte(bills.billDate, to));
  const [days, buys] = await Promise.all([
    db
      .select({
        date: bills.billDate,
        count: sql<number>`count(*)::int`,
        payable: f8(sql`sum(${bills.payable})`),
        itemTotal: f8(sql`sum(${bills.itemTotal})`),
        cash: f8(sql`sum(${bills.cash} - ${bills.changeReturned})`),
        upi: f8(sql`sum(${bills.upi})`),
        bank: f8(sql`sum(${bills.bank})`),
        due: f8(sql`sum(${bills.due})`),
        discount: f8(sql`sum(${bills.discount})`),
      })
      .from(bills)
      .where(live)
      .groupBy(bills.billDate)
      .orderBy(asc(bills.billDate)),
    db
      .select({ date: sql<string>`${boughtOn}::text`, cost: f8(sql`sum(${items.purchasePrice})`) })
      .from(items)
      .where(and(sql`${boughtOn} >= ${from}::date`, sql`${boughtOn} <= ${to}::date`))
      .groupBy(boughtOn),
  ]);
  const m = new Map(buys.map((r) => [r.date, r.cost]));
  const zero = { count: 0, payable: 0, itemTotal: 0, cash: 0, upi: 0, bank: 0, due: 0, discount: 0 };
  // days with purchases but no sales still get a row (owner only: staff never see purchases)
  const all = [...days];
  if (user.isOwner) {
    const have = new Set(days.map((d) => d.date));
    for (const b of buys) if (!have.has(b.date)) all.push({ date: b.date, ...zero });
    all.sort((a, b) => a.date.localeCompare(b.date));
  }
  return all.map((d) => ({ ...d, purchases: user.isOwner ? Math.round(m.get(d.date) ?? 0) : null }));
}

/** what is left in stock, by segment + item, valued at today's rate: (bhav × net) + making, or the fixed price */
export async function stockByCategory(rateKg: number, from = "", to = "") {
  const user = await requireUser();
  const db = await getDb();
  // share of each entry still in stock (an entry can be partly sold)
  const left = sql`(case when ${items.netWt} > 0 then greatest(${items.netWt} - ${items.soldWt}, 0) / ${items.netWt}
    when ${items.pcs} > 0 then greatest(${items.pcs} - ${items.soldPcs}, 0)::numeric / ${items.pcs} else 0 end)`;
  const rows = await db
    .select({
      type: items.type,
      category: sql<string>`min(${items.category})`,
      count: sql<number>`count(*)::int`,
      pcs: sql<number>`coalesce(sum(greatest(${items.pcs} - ${items.soldPcs}, 0)),0)::int`,
      net: f8(sql`sum(greatest(${items.netWt} - ${items.soldWt}, 0))`),
      value: f8(sql`sum(case when coalesce(${items.fixedSalePrice},0) > 0 then round(${items.fixedSalePrice} * ${left})
        else round(${items.netWt} * ${left} * ${rateKg}::numeric / 1000)
           + round((case when ${items.labourType} = 'fixed' then ${items.labour} else ${items.netWt} * ${items.labour} end) * ${left})
           + round(${items.stoneCharge} * ${left}) end)`),
      cost: f8(sql`sum(${items.purchasePrice} * ${left})`),
      missingCost: sql<number>`count(*) filter (where ${items.purchasePrice} is null)::int`,
    })
    .from(items)
    .where(whereFor({ status: "stock", from, to }))
    .groupBy(items.type, sql`lower(${items.category})`)
    .orderBy(asc(items.type), desc(sql`sum(greatest(${items.netWt} - ${items.soldWt}, 0))`));
  return user.isOwner ? rows : rows.map((r) => ({ ...r, cost: 0, missingCost: 0 }));
}

export type CreditRow = {
  key: string;
  name: string;
  mobile: string;
  billed: number;
  paid: number;
  balance: number;
  /** credit taken and money repaid between the dates asked for (all, without dates) */
  given: number;
  repaid: number;
  lastDate: string;
  bills: number;
};

/** customer credit = Σ bills.due (not cancelled) − Σ payments, by mobile (or name) */
export async function creditLedger(from = "", to = ""): Promise<CreditRow[]> {
  await requireUser();
  const db = await getDb();
  const [a, z] = [from || "0001-01-01", to || "9999-12-31"];
  const rows = await db.execute<{
    given: number;
    repaid: number;
    key: string;
    name: string;
    mobile: string;
    billed: number;
    paid: number;
    last_date: string;
    bills: number;
  }>(sql`
    with b as (
      select customer_key as key, sum(due)::float8 as billed, sum(due) filter (where bill_date between ${a}::date and ${z}::date)::float8 as given, max(bill_date)::text as last_date, count(*)::int as bills,
             (array_agg(customer_name order by id desc))[1] as name, (array_agg(mobile order by id desc))[1] as mobile
      from ${bills} where cancelled = false and due > 0 and customer_key <> '' group by customer_key
    ), p as (
      select customer_key as key, sum(amount)::float8 as paid, sum(amount) filter (where pay_date between ${a}::date and ${z}::date)::float8 as repaid, max(pay_date)::text as last_pay,
             (array_agg(customer_name order by id desc))[1] as name, (array_agg(mobile order by id desc))[1] as mobile
      from ${payments} group by customer_key
    )
    select coalesce(b.key, p.key) as key,
           coalesce(nullif(b.name,''), nullif(p.name,''), '') as name,
           coalesce(nullif(b.mobile,''), nullif(p.mobile,''), '') as mobile,
           coalesce(b.billed,0) as billed, coalesce(p.paid,0) as paid,
           coalesce(b.given,0) as given, coalesce(p.repaid,0) as repaid,
           greatest(coalesce(b.last_date,''), coalesce(p.last_pay,'')) as last_date,
           coalesce(b.bills,0) as bills
    from b full outer join p on b.key = p.key
  `);
  return rows.rows
    .map((r) => ({
      key: r.key,
      name: r.name,
      mobile: r.mobile,
      billed: Number(r.billed),
      paid: Number(r.paid),
      given: Number(r.given),
      repaid: Number(r.repaid),
      balance: Math.round(Number(r.billed) - Number(r.paid)),
      lastDate: r.last_date,
      bills: Number(r.bills),
    }))
    .sort((a, b) => b.balance - a.balance);
}

export async function customerStatement(key: string) {
  await requireUser();
  const db = await getDb();
  const [billRows, payRows] = await Promise.all([
    db
      .select({
        id: bills.id,
        billNo: bills.billNo,
        date: bills.billDate,
        payable: bills.payable,
        due: bills.due,
        name: bills.customerName,
        mobile: bills.mobile,
      })
      .from(bills)
      .where(and(eq(bills.customerKey, key), eq(bills.cancelled, false)))
      .orderBy(desc(bills.id))
      .limit(200),
    db.select().from(payments).where(eq(payments.customerKey, key)).orderBy(desc(payments.id)).limit(200),
  ]);
  return { bills: billRows, payments: payRows };
}

export async function supplierPurchases(from?: string, to?: string) {
  await requireOwner();
  const db = await getDb();
  const conds = [];
  // stock without a purchase date counts on the day it was added, like in the other reports
  if (from) conds.push(sql`${boughtOn} >= ${from}::date`);
  if (to) conds.push(sql`${boughtOn} <= ${to}::date`);
  return db
    .select({
      supplier: sql<string>`coalesce(nullif(${items.supplier}, ''), '—')`,
      count: sql<number>`count(*)::int`,
      pcs: sql<number>`sum(${items.pcs})::int`,
      net: f8(sql`sum(${items.netWt})`),
      /** purchaser net weight, and S net minus it, over the entries that have one */
      purchaserNet: f8(sql`sum(${items.supplierNetWt})`),
      difference: f8(sql`sum(${items.netWt} - ${items.supplierNetWt})`),
      withPurchaserNet: sql<number>`count(${items.supplierNetWt})::int`,
      weighed: sql<number>`count(*) filter (where ${items.netWt} > 0)::int`,
      fine: f8(sql`sum(${items.fineWt})`),
      cost: f8(sql`sum(${items.purchasePrice})`),
      missingCost: sql<number>`count(*) filter (where ${items.purchasePrice} is null)::int`,
      inStock: sql<number>`count(*) filter (where ${items.status} = 'stock')::int`,
      lastDate: sql<string | null>`max(${items.purchaseDate})::text`,
    })
    .from(items)
    .where(conds.length ? and(...conds) : undefined)
    .groupBy(sql`coalesce(nullif(${items.supplier}, ''), '—')`)
    .orderBy(desc(sql`sum(${items.fineWt})`));
}

export async function rateHistory(limit = 90, from = "", to = "") {
  await requireUser();
  const db = await getDb();
  return db
    .select({ rateDate: rates.rateDate, rateKg: rates.rateKg, createdBy: rates.createdBy })
    .from(rates)
    .where(and(from ? gte(rates.rateDate, from) : undefined, to ? lte(rates.rateDate, to) : undefined))
    .orderBy(desc(rates.rateDate))
    .limit(limit);
}
