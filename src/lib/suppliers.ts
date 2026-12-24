/** the supplier filter's value for stock without a supplier name */
export const NO_SUPPLIER = "__none";

/** no spaces around, single ones inside */
export const cleanSupplier = (name: string) => name.trim().replace(/\s+/g, " ");

/** "Ajmer", "ajmer " and "AJMER" are one supplier: keeps the first spelling */
export function uniqueSuppliers(names: string[]): string[] {
  const seen = new Map<string, string>();
  for (const n of names) {
    const v = n.trim();
    if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
}
