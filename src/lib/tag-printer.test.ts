import { describe, expect, it } from "vitest";
import { LINE_W, printerBits, TAG_H, TAG_W, tsplJob } from "./tag-printer";

const blank = () => new Uint8Array(TAG_W * TAG_H).fill(255);
const black = (bits: Uint8Array, X: number, Y: number) => (bits[Y * (LINE_W / 8) + (X >> 3)] & (0x80 >> (X & 7))) === 0;
const count = (bits: Uint8Array) => {
  let n = 0;
  for (let Y = 0; Y < TAG_H; Y++) for (let X = 0; X < LINE_W; X++) if (black(bits, X, Y)) n++;
  return n;
};

describe("tag printer (the approved print)", () => {
  it("turns the tag 180°, moves the front block 5 mm in and everything 7 dots down, 4 left", () => {
    const g = blank();
    g[0 * TAG_W + 10] = 0; // front block (barcode side), top row
    g[0 * TAG_W + 400] = 0; // back text
    const bits = printerBits(g);
    expect(count(bits)).toBe(2);
    // front: x 10 + 40 - 4 = 46, y 0 + 7 → turned: X = 815 - 46, Y = 119 - 7
    expect(black(bits, 769, 112)).toBe(true);
    // back text: only the 4 dots left
    expect(black(bits, 419, 112)).toBe(true);
  });
  it("does not move the front block onto the back text", () => {
    const g = blank();
    g[50 * TAG_W + 290] = 0; // front ends at 290
    g[50 * TAG_W + 310] = 0; // back starts at 310: no room for 40 dots
    const bits = printerBits(g);
    expect(black(bits, 815 - 286, 119 - 57)).toBe(true);
  });
  it("the ↑ ↓ fine position moves the print by whole dots", () => {
    const g = blank();
    g[20 * TAG_W + 400] = 0;
    expect(black(printerBits(g, 4), 419, 119 - 31)).toBe(true);
    expect(black(printerBits(g, -4), 419, 119 - 23)).toBe(true);
  });
  it("writes one TSPL job: darkness 8, speed 3, no page size (the printer keeps what it measured)", () => {
    const bits = printerBits(blank());
    const job = tsplJob([bits, bits]);
    const text = new TextDecoder("latin1").decode(job);
    // the size goes with every job: the Windows driver may have left 4 × 6 in in the printer (2 blank tags after each)
    expect(text.startsWith("SIZE 101.5 mm,15 mm\r\nGAP 3 mm,0 mm\r\nSPEED 3\r\nDENSITY 8\r\n")).toBe(true);
    // measuring feeds the roll: never in a print job
    expect(text).not.toContain("GAPDETECT");
    expect(text.match(/BITMAP 0,0,102,120,0,/g)).toHaveLength(2);
    expect(text.match(/PRINT 1,1/g)).toHaveLength(2);
    expect(job.length).toBe(text.indexOf("CLS") + 2 * ("CLS\r\nBITMAP 0,0,102,120,0,".length + 102 * 120 + "\r\nPRINT 1,1\r\n".length));
  });
});
