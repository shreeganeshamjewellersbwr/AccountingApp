import { todayIST } from "./dates";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const g3 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const pctFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** ₹1,23,456 */
export function rs(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  return (v < 0 ? "−₹" : "₹") + inr.format(Math.abs(Math.round(v)));
}

export function rsPlain(n: number | null | undefined): string {
  return inr.format(Math.round(Number(n ?? 0)));
}

export function rs2(n: number | null | undefined): string {
  return "₹" + inr2.format(Number(n ?? 0));
}

/** 46.250 g */
export function grams(n: number | null | undefined, unit = true): string {
  return g3.format(Number(n ?? 0)) + (unit ? " g" : "");
}

export function pct(n: number | null | undefined): string {
  return pctFmt.format(Number(n ?? 0)) + "%";
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata",
});
const timeFmt = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata",
});

/** "2026-12-11" or Date → 11/12/2026 */
export function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d.length === 10 ? d + "T12:00:00+05:30" : d) : d;
  return dateFmt.format(date);
}

export function fmtDateTime(d: string | Date | null | undefined): string {
  if (!d) return "—";
  return dateTimeFmt.format(typeof d === "string" ? new Date(d) : d);
}

/** when a bill was made: its date, with the time if it was typed on that same day */
export function fmtBillDate(billDate: string, createdAt: string | Date): string {
  const at = new Date(createdAt);
  return todayIST(at) === billDate ? fmtDateTime(at) : fmtDate(billDate);
}

export function fmtTime(d: string | Date | null | undefined): string {
  if (!d) return "";
  return timeFmt.format(typeof d === "string" ? new Date(d) : d);
}

/** keep the last 10 digits of an Indian mobile number */
export function cleanMobile(m: string | null | undefined): string {
  const digits = String(m ?? "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function customerKey(name: string, mobile: string): string {
  const m = cleanMobile(mobile);
  if (m.length === 10) return m;
  const n = name.trim().toLowerCase().replace(/\s+/g, " ");
  return n ? "n:" + n : "";
}
