import { describe, expect, it } from "vitest";
import { fmtBillDate, fmtDate } from "./format";
import { addDays, dmyToYmd, isYmd, maskDmy, quickRanges, readRange, ymdToDmy } from "./dates";

describe("dates", () => {
  it("accepts only real days", () => {
    expect(isYmd("2026-12-23")).toBe(true);
    expect(isYmd("2028-02-29")).toBe(true);
    for (const bad of ["2026-02-31", "2027-02-29", "2026-13-01", "2026-00-10", "23-12-2026", "", undefined, ["2026-12-23"]]) expect(isYmd(bad)).toBe(false);
  });
  it("types and shows DD/MM/YYYY", () => {
    expect(ymdToDmy("2026-12-23")).toBe("23/12/2026");
    expect(dmyToYmd("23/12/2026")).toBe("2026-12-23");
    for (const bad of ["31/02/2026", "12/23/2026", "23/12/202", ""]) expect(dmyToYmd(bad)).toBeNull();
    expect(["2", "231", "23122026", "5/", "5/1/", "5/1/2026", "23-12-2026", "23/12/2026x"].map(maskDmy)).toEqual(["2", "23/1", "23/12/2026", "05", "05/01", "05/01/2026", "23/12/2026", "23/12/2026"]);
    expect(fmtDate("2026-12-05")).toBe("05/12/2026");
  });
  it("shows a bill's own date, with the time only when it was typed that day", () => {
    // 20:00 UTC on the 22nd is already the 23rd in India
    expect(fmtBillDate("2026-12-23", "2026-12-22T20:00:00Z")).toMatch(/^23\/12\/2026, 1:30/);
    expect(fmtBillDate("2026-12-20", "2026-12-22T20:00:00Z")).toBe("20/12/2026");
  });
  it("reads a date range: real days only, the older one first, open ends allowed", () => {
    expect(readRange({ from: "2026-12-01", to: "2026-12-24" })).toEqual({ from: "2026-12-01", to: "2026-12-24" });
    expect(readRange({ from: "2026-12-24", to: "2026-12-01" })).toEqual({ from: "2026-12-01", to: "2026-12-24" });
    expect(readRange({ from: "2026-02-31", to: "2026-12-01" })).toEqual({ from: "", to: "2026-12-01" });
    expect(readRange({})).toEqual({ from: "", to: "" });
  });
  it("knows last month over a year end", () => {
    expect(quickRanges("2027-01-05").lastMonth).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(quickRanges("2027-01-05").week).toEqual({ from: "2026-12-30", to: "2027-01-05" });
  });
  it("moves over month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
