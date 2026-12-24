import { readRange } from "@/lib/dates";

/** All bills filters, kept in the address */
export type BillFilters = { q: string; from: string; to: string; supplier: string };

export function readBillFilters(sp: Record<string, string | string[] | undefined>): BillFilters {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  return { q: s("q"), supplier: s("supplier"), ...readRange(sp) };
}

export function billsHref(f: BillFilters, extra: Record<string, string> = {}) {
  const sp = new URLSearchParams();
  for (const k of ["q", "from", "to", "supplier"] as const) if (f[k].trim()) sp.set(k, f[k].trim());
  for (const [k, v] of Object.entries(extra)) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `/billing/bills?${qs}` : "/billing/bills";
}
