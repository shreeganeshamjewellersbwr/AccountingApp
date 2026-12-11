/** CSV with a UTF-8 BOM so Excel shows Hindi text correctly */
export function toCsv(headers: string[], rows: (string | number | boolean | null | undefined | Date)[][]): string {
  const esc = (v: unknown) => {
    if (v == null) return "";
    let s = v instanceof Date ? v.toISOString() : String(v);
    // Spreadsheet formula injection: text such as a customer named "=HYPERLINK(…)" would run as a
    // formula in Excel. Prefix such text with ' (numbers, including negatives, are left alone).
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
}
