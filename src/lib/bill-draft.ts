"use client";

import { useSyncExternalStore } from "react";
import type { BillType } from "./billing";

/**
 * The bill being typed at the counter. Kept in localStorage so it survives a
 * page reload, and so "Add to bill" on a stock item can add to it.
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
};

export type Draft = {
  customerName: string;
  mobile: string;
  lines: DraftLine[];
  cash: string;
  upi: string;
  bank: string;
  note: string;
};

const KEY = "sg.billDraft.v2";

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()));

export function blankLine(type: BillType = "925", rate = ""): DraftLine {
  return { key: newKey(), type, product: "", qty: "1", weight: "", rate, labour: "", discount: "", itemId: null, tag: "" };
}

export const EMPTY_DRAFT: Draft = { customerName: "", mobile: "", lines: [], cash: "", upi: "", bank: "", note: "" };

let cache: Draft | null = null;
const listeners = new Set<() => void>();

function read(): Draft {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...EMPTY_DRAFT, ...(JSON.parse(raw) as Partial<Draft>) } : EMPTY_DRAFT;
  } catch {
    cache = EMPTY_DRAFT;
  }
  return cache;
}

function write(next: Draft) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: keep in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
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

/** a stock item as a bill line: weight and labour per piece, rate left for the counter to type */
export function draftLineFromItem(it: {
  id: number;
  tag: string;
  category: string;
  name: string;
  pcs: number;
  netWt: number;
  purity: number;
  labourType: string;
  labour: number;
}): DraftLine {
  const pcs = Math.max(1, it.pcs || 1);
  const labourPerPiece = it.labourType === "fixed" ? it.labour / pcs : (it.labour * it.netWt) / pcs;
  return {
    ...blankLine(Number(it.purity) === 92.5 ? "925" : "jhewar"),
    product: it.category || it.name,
    qty: String(pcs),
    weight: r3(it.netWt / pcs),
    labour: labourPerPiece ? String(Math.round(labourPerPiece)) : "",
    itemId: it.id,
    tag: it.tag,
  };
}
