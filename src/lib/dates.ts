/** The shop works on India time; Vercel servers run on UTC. */
const ymd = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** today's date in IST as YYYY-MM-DD */
export function todayIST(now: Date = new Date()): string {
  return ymd.format(now);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function startOfMonth(dateStr: string): string {
  return dateStr.slice(0, 8) + "01";
}

export function isYmd(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  // a real day: 2026-02-31 would make the database refuse the query
  const d = new Date(s + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** no bill is older than this: catches a wrongly typed year (1220, 0206) */
export const FIRST_BILL_DATE = "2020-01-01";

/* ---------- dates typed and shown as DD/MM/YYYY ---------- */

/** "2026-12-23" → "23/12/2026" */
export const ymdToDmy = (s: string) => s.split("-").reverse().join("/");

/** "23/12/2026" → "2026-12-23"; null when it is not complete or not a real day */
export function dmyToYmd(s: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  const ymd = m && `${m[3]}-${m[2]}-${m[1]}`;
  return ymd && isYmd(ymd) ? ymd : null;
}

/** puts the slashes in while a date is typed: 23122026 → 23/12/2026, 5/1/ → 05/01/ */
export function maskDmy(text: string): string {
  const padded = text.replace(/^(\d)\D/, "0$1/").replace(/^(\d\d)\D?(\d)\D/, "$1/0$2/");
  const d = padded.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
}

/** ?from=&to= of a page: only real days ("" = open end), and the older day always first */
export function readRange(sp: Record<string, string | string[] | undefined>): { from: string; to: string } {
  const from = isYmd(sp.from) ? sp.from : "";
  const to = isYmd(sp.to) ? sp.to : "";
  return from && to && from > to ? { from: to, to: from } : { from, to };
}

/** the usual ranges, up to today */
export function quickRanges(today: string) {
  const month = startOfMonth(today);
  const lastDay = addDays(month, -1);
  return {
    today: { from: today, to: today },
    yesterday: { from: addDays(today, -1), to: addDays(today, -1) },
    week: { from: addDays(today, -6), to: today },
    month: { from: month, to: today },
    lastMonth: { from: startOfMonth(lastDay), to: lastDay },
  };
}
