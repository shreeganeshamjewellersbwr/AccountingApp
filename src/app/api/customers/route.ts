import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { bills } from "@/db/schema";
import { getCurrentUser } from "@/server/auth";

export type CustomerHit = { name: string; mobile: string; bills: number; lastDate: string };

/** past customers for the bill composer: ?q=part of a name or mobile. Latest name + mobile per customer. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 40);
  if (q.length < 2) return Response.json({ customers: [] });
  const digits = q.replace(/\D/g, "");
  const like = `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

  const db = await getDb();
  const rows = await db.execute<{ name: string | null; mobile: string | null; bills: number; last_date: string }>(sql`
    select (array_agg(customer_name order by id desc) filter (where customer_name <> ''))[1] as name,
           (array_agg(mobile order by id desc) filter (where mobile <> ''))[1] as mobile,
           count(*)::int as bills,
           max(bill_date)::text as last_date
    from ${bills}
    where customer_key <> '' and (
      customer_name ilike ${like}
      ${digits.length >= 3 ? sql`or mobile like ${digits + "%"}` : sql``}
    )
    group by customer_key
    order by max(id) desc
    limit 8`);
  const customers: CustomerHit[] = rows.rows.map((r) => ({ name: r.name ?? "", mobile: r.mobile ?? "", bills: Number(r.bills), lastDate: r.last_date }));
  return Response.json({ customers });
}
