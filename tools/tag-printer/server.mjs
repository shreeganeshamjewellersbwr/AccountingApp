// SGJ Tag Printer: passes print jobs from the SGJ app to the label printer on this computer.
// Listens only on this computer (127.0.0.1), and takes jobs only from the app's own addresses.
// The app builds the printer code (TSPL); this only hands the bytes to Windows' printer queue.
import http from "node:http";
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "1.0.0";
const PORT = 17777;
const PRINTER = process.env.SGJ_TAG_PRINTER || "4BARCODE 4B-2054TG";
const HERE = dirname(fileURLToPath(import.meta.url));
const SEND = join(HERE, "send-raw.ps1");
const ORIGINS = new Set([
  "https://shreeganeshamjewellersapp.vercel.app",
  "https://app.shreeganeshamjewellers.com",
  "http://localhost:3000",
  "http://localhost:3123",
]);
const MAX_BYTES = 5 * 1024 * 1024;

function ps(args) {
  return new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", ...args], { windowsHide: true, timeout: 60000 }, (err, stdout, stderr) =>
      err ? reject(new Error((stderr || err.message).trim())) : resolve(stdout.trim()),
    );
  });
}

let statusCache = { at: 0, value: "" };
async function printerStatus() {
  if (Date.now() - statusCache.at < 5000) return statusCache.value;
  let value;
  try {
    value = await ps(["-Command", `(Get-Printer -Name '${PRINTER.replace(/'/g, "''")}').PrinterStatus`]);
  } catch {
    value = "not found";
  }
  statusCache = { at: Date.now(), value };
  return value;
}

function send(res, origin, code, body) {
  const headers = { "content-type": "application/json", "cache-control": "no-store" };
  if (origin && ORIGINS.has(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["vary"] = "origin";
  }
  res.writeHead(code, headers);
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);

  if (req.method === "OPTIONS") {
    if (!origin || !ORIGINS.has(origin)) return send(res, null, 403, { ok: false, error: "not allowed" });
    res.writeHead(204, {
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      // Chrome asks before a website talks to this computer
      "access-control-allow-private-network": "true",
      "access-control-max-age": "600",
      vary: "origin",
    });
    return res.end();
  }

  if (req.method === "GET" && url.pathname === "/status") {
    return send(res, origin, 200, { ok: true, version: VERSION, printer: PRINTER, printerStatus: await printerStatus() });
  }

  if (req.method === "POST" && url.pathname === "/print") {
    // only the SGJ app may print (no other website)
    if (!origin || !ORIGINS.has(origin)) return send(res, null, 403, { ok: false, error: "not allowed" });
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BYTES) return send(res, origin, 413, { ok: false, error: "job too big" });
      chunks.push(c);
    }
    const job = Buffer.concat(chunks);
    if (!job.length) return send(res, origin, 400, { ok: false, error: "empty job" });
    const dir = mkdtempSync(join(tmpdir(), "sgj-tag-"));
    const file = join(dir, "job.prn");
    try {
      writeFileSync(file, job);
      const out = await ps(["-File", SEND, "-File", file, "-Printer", PRINTER]);
      const written = Number(/written (\d+)/.exec(out)?.[1] ?? -1);
      if (written !== job.length) throw new Error(out || "the printer did not take the job");
      console.log(new Date().toISOString(), "printed", job.length, "bytes");
      return send(res, origin, 200, { ok: true, bytes: job.length });
    } catch (e) {
      console.error(new Date().toISOString(), "print failed:", e.message);
      return send(res, origin, 500, { ok: false, error: `Printer: ${e.message}` });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  send(res, origin, 404, { ok: false, error: "not found" });
});

server.on("error", (e) => {
  // already running (started twice): nothing to do
  if (e.code === "EADDRINUSE") process.exit(0);
  throw e;
});
server.listen(PORT, "127.0.0.1", () => console.log(`SGJ Tag Printer ${VERSION} on http://127.0.0.1:${PORT} → ${PRINTER}`));
