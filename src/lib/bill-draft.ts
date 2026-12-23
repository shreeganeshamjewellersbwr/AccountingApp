"use client";

import { useSyncExternalStore } from "react";
import { isBillType, labourPerGram, type BillType } from "./billing";

/**
 * The bill being typed at the counter. Kept in memory while the app is open, so
 * "Add to bill" on a stock item can add to it; a page refresh starts a clean bill.
 * Numbers stay as the typed text until the bill is saved.
 */

export type DraftLine = {
  key: string;
  type: BillType;
  product: string;
  qty: string;
  /** grams per piece */
  weight: string;
  /** ₹ per gram */
  rate: string;
  /** ₹ per piece */
  labour: string;
  discount: string;
  /** set when the line came from a stock item */
  itemId: number | null;
  tag: string;
  /** a segment sold either way (999 Murti): true = MRP per piece, otherwise by weight */
  mrp?: boolean;
};

export type Draft = {
  /** YYYY-MM-DD; "" = today; a half-typed date stays as typed */
  date: string;
  customerName: string;
  mobile: string;
  lines: DraftLine[];
  cash: string;
  upi: string;
  bank: string;
  note: string;
  /** set while a saved bill is being changed (owner) */
  editId?: number;
};

const KEY = "sg.billDraft.v2";

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()));

export function blankLine(type: BillType = "925", rate = ""): DraftLine {
  return { key: newKey(), type, product: "", qty: "1", weight: "", rate, labour: "", discount: "", itemId: null, tag: "" };
}

export const EMPTY_DRAFT: Draft = { date: "", customerName: "", mobile: "", lines: [], cash: "", upi: "", bank: "", note: "" };

let cache: Draft | null = null;
const listeners = new Set<() => void>();

function read(): Draft {
  if (cache) return cache;
  // the bill lives only while the app is open: a refresh starts a clean bill.
  // Older versions kept it in the browser, so drop any copy left behind.
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
  cache = EMPTY_DRAFT;
  return cache;
}

function write(next: Draft) {
  cache = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDraft(): Draft {
  return useSyncExternalStore(subscribe, read, () => EMPTY_DRAFT);
}

export function updateDraft(fn: (d: Draft) => Draft) {
  write(fn(read()));
}

export function clearDraft() {
  write(EMPTY_DRAFT);
}

/** returns false when that stock item is already on the bill */
export function addLineToDraft(line: DraftLine): boolean {
  const d = read();
  if (line.itemId != null && d.lines.some((l) => l.itemId === line.itemId)) return false;
  // replace a single untouched empty line instead of adding below it
  const lines = d.lines.length === 1 && !d.lines[0].product && !d.lines[0].weight ? [] : d.lines;
  write({ ...d, lines: [...lines, line] });
  return true;
}

const r3 = (n: number) => String(Math.round(n * 1000) / 1000);

/**
 * A scanned stock entry as a bill line: its type, item and labour (per gram on 92.5).
 * One piece of what is left, at the average weight per piece; the counter can change it.
 * The rate is filled by the caller.
 */
export function draftLineFromItem(it: {
  id: number;
  tag: string;
  type?: string;
  category: string;
  name: string;
  pcs: number;
  netWt: number;
  soldWt?: number;
  soldPcs?: number;
  purity: number;
  labourType: string;
  labour: number;
}): DraftLine {
  const type: BillType = isBillType(it.type) ? it.type : Number(it.purity) === 92.5 ? "925" : "jhewar";
  const fixed = it.labourType === "fixed";
  const pcsLeft = Math.max(1, it.pcs - (it.soldPcs ?? 0));
  const wtLeft = Math.max(0, it.netWt - (it.soldWt ?? 0));
  const perPc = wtLeft / pcsLeft;
  // weight segments take making per gram; MRP pieces their price per piece
  const labour =
    labourPerGram(type) && perPc > 0
      ? fixed
        ? Math.round((it.labour / it.netWt) * 100) / 100
        : it.labour
      : Math.round(fixed ? it.labour / Math.max(1, it.pcs) : it.labour * perPc);
  return {
    ...blankLine(type),
    product: it.category || it.name,
    qty: "1",
    weight: perPc > 0 ? r3(perPc) : "",
    labour: labour ? String(labour) : "",
    itemId: it.id,
    tag: it.tag,
    mrp: !(perPc > 0),
  };
}
