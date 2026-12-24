import { readRange } from "@/lib/dates";

/** Stock page filters, kept in the address so a filtered view can be reloaded or shared. */
export type StockFilters = {
  q: string;
  status: "stock" | "sold" | "all";
  /** item name, set by clicking a row of the "By item" table */
  category: string;
  type: string;
  supplier: string;
  from: string;
  to: string;
  sort: "new" | "old" | "heavy" | "tag";
  view: "list" | "items";
};

/** the address of the stock page with these filters (defaults left out) */
export function stockHref(f: StockFilters, extra: Record<string, string> = {}) {
  const sp = new URLSearchParams();
  if (f.q.trim()) sp.set("q", f.q.trim());
  if (f.status !== "stock") sp.set("status", f.status);
  if (f.type) sp.set("type", f.type);
  if (f.category) sp.set("category", f.category);
  if (f.supplier) sp.set("supplier", f.supplier);
  if (f.from) sp.set("from", f.from);
  if (f.to) sp.set("to", f.to);
  if (f.sort !== "new") sp.set("sort", f.sort);
  if (f.view !== "list") sp.set("view", f.view);
  for (const [k, v] of Object.entries(extra)) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `/goods?${qs}` : "/goods";
}

type Params = Record<string, string | string[] | undefined>;

/** reads the filters from the address (anything unknown falls back to the default) */
export function readStockFilters(sp: Params): StockFilters {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const sort = s("sort");
  return {
    q: s("q"),
    status: s("status") === "sold" || s("status") === "all" ? (s("status") as "sold" | "all") : "stock",
    category: s("category"),
    type: s("type"),
    supplier: s("supplier"),
    ...readRange(sp),
    sort: sort === "old" || sort === "heavy" || sort === "tag" ? sort : "new",
    view: s("view") === "items" ? "items" : "list",
  };
}
