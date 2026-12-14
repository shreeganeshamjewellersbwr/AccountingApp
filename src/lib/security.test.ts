import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toCsv } from "./csv";
import { cleanPin, isValidPin } from "./pin-rules";
import { safeNextPath } from "./safe-path";

describe("safeNextPath (where login sends you afterwards)", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/billing")).toBe("/billing");
    expect(safeNextPath("/reports/sales?from=2026-01-01")).toBe("/reports/sales?from=2026-01-01");
  });

  it("refuses other sites", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "\\\\evil.com", "https://evil.com", "javascript:alert(1)", "/\t/evil.com", "", "billing"]) {
      expect(safeNextPath(bad), bad).toBe("/");
    }
  });
});

describe("toCsv", () => {
  it("defuses spreadsheet formulas in text", () => {
    const csv = toCsv(["name"], [["=HYPERLINK(\"http://x\")"], ["+91 98290"], ["@SUM(A1)"], ["Ramesh"]]);
    const lines = csv.replace(/^﻿/, "").split("\r\n");
    expect(lines[1]).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(lines[2]).toBe("'+91 98290");
    expect(lines[3]).toBe("'@SUM(A1)");
    expect(lines[4]).toBe("Ramesh");
  });

  it("leaves numbers alone, including negative ones", () => {
    const csv = toCsv(["a", "b", "c"], [[-50, "-50.25", 3150]]);
    expect(csv.replace(/^﻿/, "").split("\r\n")[1]).toBe("-50,-50.25,3150");
  });
});

describe("barcode scanner engine", () => {
  it("is bundled in public/vendor for the installed zxing-wasm version", () => {
    const root = process.cwd();
    const pkg = JSON.parse(readFileSync(join(root, "node_modules/zxing-wasm/package.json"), "utf8"));
    const file = join(root, `public/vendor/zxing_reader-${pkg.version}.wasm`);
    // after upgrading barcode-detector, copy node_modules/zxing-wasm/dist/reader/zxing_reader.wasm here
    expect(existsSync(file), file).toBe(true);
    const installed = readFileSync(join(root, "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm"));
    const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
    expect(hash(readFileSync(file))).toBe(hash(installed));
  });
});

describe("PIN rules (exactly 4 digits)", () => {
  it("accepts only 4 digits", () => {
    expect(isValidPin("9461")).toBe(true);
    for (const bad of ["946", "94612", "12a4", "", "١٢٣٤"]) expect(isValidPin(bad), bad).toBe(false);
  });
  it("drops extra digits typed by mistake", () => {
    expect(cleanPin("94612")).toBe("9461");
    expect(cleanPin("9 4-6x1")).toBe("9461");
  });
});

describe("login lasts 2 hours", () => {
  afterEach(() => vi.useRealTimers());
  it("a session works just before 2 hours and not after", async () => {
    const { signSession, verifySession } = await import("./session-token");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T10:00:00Z"));
    const token = await signSession({ uid: 1, role: "owner", name: "Matikant", sv: 0 });
    vi.setSystemTime(new Date("2026-12-14T11:59:00Z"));
    expect(await verifySession(token)).not.toBeNull();
    vi.setSystemTime(new Date("2026-12-14T12:00:01Z"));
    expect(await verifySession(token)).toBeNull();
  });
});

describe("old 30-day logins", () => {
  afterEach(() => vi.useRealTimers());
  it("end 2 hours after they began", async () => {
    const { SignJWT } = await import("jose");
    const { verifySession } = await import("./session-token");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T10:00:00Z"));
    const old = await new SignJWT({ uid: 1, role: "owner", name: "Matikant", sv: 0 })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("30d")
      .sign(new TextEncoder().encode("dev-only-secret-change-me-dev-only-secret"));
    vi.setSystemTime(new Date("2026-12-14T13:00:00Z"));
    expect(await verifySession(old)).toBeNull();
  });
});
