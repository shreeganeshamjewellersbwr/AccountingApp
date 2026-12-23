import { describe, expect, it } from "vitest";
import { addDays, isYmd } from "./dates";

describe("dates", () => {
  it("accepts only real days", () => {
    expect(isYmd("2026-12-23")).toBe(true);
    expect(isYmd("2028-02-29")).toBe(true);
    for (const bad of ["2026-02-31", "2027-02-29", "2026-13-01", "2026-00-10", "23-12-2026", "", undefined, ["2026-12-23"]]) expect(isYmd(bad)).toBe(false);
  });
  it("moves over month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
