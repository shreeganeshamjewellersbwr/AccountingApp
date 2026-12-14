"use client";

import { useSyncExternalStore } from "react";
import { isBillType, type BillType } from "./billing";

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
  const pcsLeft = Math.max(1, it.pcs - (it.soldPcs ?? 0));
  const wtLeft = Math.max(0, it.netWt - (it.soldWt ?? 0));
  const perPc = wtLeft / pcsLeft;
  // 92.5 bills take labour per gram; other types per piece
  const labour =
    type === "925"
      ? it.labourType === "fixed"
        ? it.netWt > 0 ? Math.round((it.labour / it.netWt) * 100) / 100 : 0
        : it.labour
      : Math.round(it.labourType === "fixed" ? it.labour / Math.max(1, it.pcs) : it.labour * perPc);
  return {
    ...blankLine(type),
    product: it.category || it.name,
    qty: "1",
    weight: perPc > 0 ? r3(perPc) : "",
    labour: labour ? String(labour) : "",
    itemId: it.id,
    tag: it.tag,
  };
}
