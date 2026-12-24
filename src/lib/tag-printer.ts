/**
 * Folding tags straight to the shop's label printer (TSPL, 203 dpi), through the small
 * "SGJ Tag Printer" helper on the computer the printer is plugged into (set up from /bat_file:
 * public/downloads/SGJ-Tag-Printer-Setup.bat).
 *
 * The tag is drawn the way the owner approved on paper (Dec 2026): drawn at 4× (32 px per mm),
 * shrunk evenly to the printer's 8 dots per mm, black where the average is under 150; the front
 * block (barcode, tag no, logo, supplier · MR) moved 5 mm in from the tag's edge, everything 7 dots
 * down from the top, everything 4 dots to the left; turned 180° and laid at the far end of the 102 mm tag. Darkness 8, speed 3.
 * The tag size goes with every job: any print through the Windows driver leaves its own page (4 × 6 in)
 * in the printer, and tags printed after that skipped two blank ones each time.
 */

export const TAG_HELPER = "http://127.0.0.1:17777";

/** the tag picture in printer dots: 91 × 15 mm */
export const TAG_W = 728;
export const TAG_H = 120;
/** the whole tag across the print head, 102 mm; the picture sits at its far end */
export const LINE_W = 816;
const SCALE = 4;
/** front block: 5 mm in from the edge; whole print: 7 dots below the top */
const FRONT_SHIFT = 40;
const DOWN = 7;
/** whole print half a mm to the left (owner's wish, 24 Dec 2026) */
const LEFT = 4;
/** the front block ends before this column, the back text starts after it */
const FRONT_LIMIT = 300;

/** 812 dots across (the driver's own width, so the print keeps its place), one 15 mm tag, 3 mm gap */
const TAG_SIZE = "SIZE 101.5 mm,15 mm\r\nGAP 3 mm,0 mm\r\n";

export const PRINT_SETTINGS = { density: 8, speed: 3 };

/** grey picture (TAG_W × TAG_H, 0 = black) → the printer's bitmap rows: 1 bit a dot, 1 = white */
export function printerBits(
  grey: Uint8Array | Uint8ClampedArray,
  extraDown = 0,
): Uint8Array {
  const W = TAG_W,
    H = TAG_H;
  const ink = (x: number, y: number) => grey[y * W + x] < 128;
  let lastFront = -1;
  let firstBack = W;
  for (let x = 0; x < W; x++) {
    let any = false;
    for (let y = 0; y < H && !any; y++) any = ink(x, y);
    if (!any) continue;
    if (x < FRONT_LIMIT) lastFront = x;
    else if (x < firstBack) firstBack = x;
  }
  // move the front block only if it stays clear of the back text
  const shift =
    lastFront >= 0 && lastFront + 1 + FRONT_SHIFT < firstBack ? FRONT_SHIFT : 0;
  const down = Math.max(0, Math.min(H - 1, DOWN + extraDown));
  const bpr = LINE_W / 8;
  const bits = new Uint8Array(bpr * H).fill(0xff);
  for (let y = 0; y + down < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!ink(x, y)) continue;
      const nx = (x <= lastFront ? x + shift : x) - LEFT;
      if (nx < 0 || nx >= W) continue;
      const ny = y + down;
      // turned 180° and laid at the far end of the 102 mm line
      const X = LINE_W - 1 - nx;
      const Y = H - 1 - ny;
      bits[Y * bpr + (X >> 3)] &= ~(0x80 >> (X & 7));
    }
  }
  return bits;
}

const enc = (s: string) => new TextEncoder().encode(s);

/** one print job for many tags */
export function tsplJob(
  tags: Uint8Array[],
  settings = PRINT_SETTINGS,
): Uint8Array {
  const parts: Uint8Array[] = [
    enc(
      `${TAG_SIZE}SPEED ${settings.speed}\r\nDENSITY ${settings.density}\r\nSET RIBBON ON\r\nDIRECTION 0,0\r\nREFERENCE 0,0\r\nOFFSET 0 mm\r\nSET TEAR ON\r\n`,
    ),
  ];
  for (const bits of tags) {
    parts.push(
      enc(`CLS\r\nBITMAP 0,0,${LINE_W / 8},${TAG_H},0,`),
      bits,
      enc("\r\nPRINT 1,1\r\n"),
    );
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** the printer measures the tag length and the gap again (after a new roll) */
export const CALIBRATE_JOB = () => enc("GAPDETECT\r\n");

/** 4 × 4 blocks averaged → one printer dot; black where the average is under 150 */
export function shrinkToDots(
  rgba: Uint8ClampedArray,
  width: number,
): Uint8Array {
  const out = new Uint8Array(TAG_W * TAG_H);
  for (let y = 0; y < TAG_H; y++) {
    for (let x = 0; x < TAG_W; x++) {
      let sum = 0;
      for (let dy = 0; dy < SCALE; dy++) {
        const row = (y * SCALE + dy) * width;
        for (let dx = 0; dx < SCALE; dx++) {
          const i = (row + x * SCALE + dx) * 4;
          sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
        }
      }
      out[y * TAG_W + x] = sum / (SCALE * SCALE) < 150 ? 0 : 255;
    }
  }
  return out;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error("image"));
    img.src = src;
  });
}

/** draws one rendered label (.label-box of the folding tag) at 4× and returns its printer dots */
export async function rasterLabel(box: HTMLElement): Promise<Uint8Array> {
  await document.fonts.ready;
  const cw = TAG_W * SCALE;
  const ch = TAG_H * SCALE;
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, cw, ch);

  const base = box.getBoundingClientRect();
  const s = cw / base.width;
  const at = (r: DOMRect) => ({
    x: (r.left - base.left) * s,
    y: (r.top - base.top) * s,
    w: r.width * s,
    h: r.height * s,
  });

  // pictures: the logo
  for (const img of Array.from(box.querySelectorAll("img"))) {
    if (!img.complete || !img.naturalWidth)
      await new Promise((r) => img.addEventListener("load", r, { once: true }));
    const p = at(img.getBoundingClientRect());
    ctx.drawImage(img, p.x, p.y, p.w, p.h);
  }

  // barcode / QR: drawn from their vector, each bar on whole printer dots
  for (const svg of Array.from(box.querySelectorAll("svg"))) {
    const p = at(svg.getBoundingClientRect());
    if (p.w < 1 || p.h < 1) continue;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    if (!copy.getAttribute("viewBox")) {
      const w = parseFloat(svg.getAttribute("width") ?? "");
      const h = parseFloat(svg.getAttribute("height") ?? "");
      if (w && h) copy.setAttribute("viewBox", `0 0 ${w} ${h}`);
    }
    copy.setAttribute("width", String(Math.round(p.w)));
    copy.setAttribute("height", String(Math.round(p.h)));
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.removeAttribute("style");
    copy.removeAttribute("class");
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(copy)], {
        type: "image/svg+xml",
      }),
    );
    try {
      const pic = await loadImage(url);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        pic,
        Math.round(p.x / SCALE) * SCALE,
        Math.round(p.y),
        Math.round(p.w),
        Math.round(p.h),
      );
      ctx.imageSmoothingEnabled = true;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // text, where the page put it, in the same font
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    if (!text.trim()) continue;
    const el = node.parentElement!;
    if (el.closest("svg")) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    range.selectNodeContents(node);
    const r = range.getClientRects()[0];
    if (!r || r.width === 0) continue;
    const p = at(r);
    ctx.save();
    // long text is cut where the page cuts it
    const clip = at(el.getBoundingClientRect());
    ctx.beginPath();
    ctx.rect(clip.x, clip.y - 2 * s, clip.w, clip.h + 4 * s);
    ctx.clip();
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * s}px ${cs.fontFamily}`;
    const ls = parseFloat(cs.letterSpacing);
    ctx.letterSpacing = Number.isFinite(ls) ? `${ls * s}px` : "0px";
    ctx.fillStyle = "#000";
    ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(text);
    ctx.fillText(text, p.x, p.y + m.fontBoundingBoxAscent);
    ctx.restore();
  }

  return shrinkToDots(ctx.getImageData(0, 0, cw, ch).data, cw);
}

async function call(
  path: string,
  init?: RequestInit,
  ms = 4000,
): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(TAG_HELPER + path, {
      ...init,
      signal: ctl.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

export type HelperStatus = {
  ok: boolean;
  printer?: string;
  printerStatus?: string;
  version?: string;
};

/** is the helper running on this computer? (null = no). Waits long: the first time, Chrome asks the
 * shop to allow the site to reach this computer and the check waits for that answer; without a
 * helper the connection is refused at once anyway. */
export async function helperStatus(): Promise<HelperStatus | null> {
  try {
    const res = await call("/status", undefined, 60000);
    return res.ok ? ((await res.json()) as HelperStatus) : null;
  } catch {
    return null;
  }
}

/** sends a ready printer job; throws with the helper's message */
export async function sendToPrinter(job: Uint8Array): Promise<void> {
  const res = await call(
    "/print",
    {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: job as BodyInit,
    },
    30000,
  );
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
  };
  if (!res.ok || !data.ok)
    throw new Error(data.error || `Printer helper: ${res.status}`);
}
