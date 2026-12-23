"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Plus, X } from "lucide-react";
import { addProduct } from "@/app/actions/products";
import { focusNextField } from "@/components/client-ui";
import { useLang, useT } from "@/components/lang";
import { Field, Input, cn } from "@/components/ui";
import { billTypeLabel, type BillType } from "@/lib/billing";
import { productOptions } from "@/lib/products";

/* product name: pick from the type's list, or type a new one and add it to the list */
export function ProductPicker({
  type,
  value,
  extra,
  onChange,
  onAdded,
  label,
}: {
  type: BillType;
  value: string;
  extra: string[];
  onChange: (v: string) => void;
  onAdded: (type: BillType, name: string) => void;
  /** field label (default "Product") */
  label?: string;
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  // row picked out with ↑ ↓ (-1: none); the last row can be "Add …"
  const [active, setActive] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  const [adding, startAdd] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const options = useMemo(() => productOptions(type, extra, lang), [type, extra, lang]);
  const selected = options.find((o) => o.name === value);
  const q = value.trim().toLowerCase();
  const shown = !q || selected ? options : options.filter((o) => o.label.toLowerCase().includes(q) || o.name.toLowerCase().includes(q));
  const exact = options.find((o) => o.name.toLowerCase() === q || o.label.toLowerCase() === q);
  const typeName = billTypeLabel(type, lang);
  const canAdd = !!value.trim() && !exact;
  const rows = shown.length + (canAdd ? 1 : 0);

  function pick(name: string, next = false) {
    onChange(name);
    setOpen(false);
    setActive(-1);
    // chosen with the keyboard: go on to the next field
    if (next && box.current) {
      const from = box.current;
      setTimeout(() => focusNextField(from), 0);
    }
  }

  function move(step: number) {
    if (!rows) return;
    setOpen(true);
    const n = active < 0 ? (step > 0 ? 0 : rows - 1) : (active + step + rows) % rows;
    setActive(n);
    list.current?.querySelectorAll("[data-row]")[n]?.scrollIntoView({ block: "nearest" });
  }

  function addNew() {
    const name = value.trim();
    if (!name) return;
    startAdd(async () => {
      const res = await addProduct({ type, name });
      if (!res.ok) return void toast.error(res.error);
      onAdded(type, res.data!.name);
      pick(res.data!.name);
      toast.success(t(`“${res.data!.name}” added to ${typeName}`, `“${res.data!.name}” ${typeName} में जोड़ा`));
    });
  }

  return (
    <div
      ref={box}
      className="relative"
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <Field label={label ?? t("Product", "प्रोडक्ट")}>
        <div className="relative">
          <Input
            value={selected ? selected.label : value}
            onChange={(e) => {
              onChange(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                move(e.key === "ArrowDown" ? 1 : -1);
              }
              if (e.key === "Enter") {
                e.preventDefault();
                if (open && active >= 0 && active < shown.length) pick(shown[active].name, true);
                else if (open && active >= 0 && canAdd) addNew();
                else if (exact) pick(exact.name, true);
                else if (shown.length === 1) pick(shown[0].name, true);
                else if (value.trim()) addNew();
                else move(1);
              }
              if (e.key === "Escape") {
                setOpen(false);
                setActive(-1);
              }
            }}
            placeholder={t(`Choose or type a ${typeName} product`, `${typeName} का प्रोडक्ट चुनें या लिखें`)}
            className="pr-10"
            autoComplete="off"
          />
          {value && (
            <button
              type="button"
              aria-label={t("Clear", "साफ़")}
              onClick={() => {
                onChange("");
                setOpen(true);
              }}
              className="absolute inset-y-0 right-2 my-auto flex size-8 items-center justify-center rounded-lg text-muted hover:bg-ink/5"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </Field>
      {open && (
        <div ref={list} className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-2xl border border-line bg-surface p-1.5 shadow-[var(--shadow-lift)]">
          {shown.map((o, i) => (
            <button
              key={o.name}
              type="button"
              data-row
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(o.name)}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[15px]",
                o.name === value && "bg-brand-50 text-brand",
                i === active && "bg-surface-2 ring-1 ring-ink/25",
              )}
            >
              {o.label}
              {o.name === value && <Check className="size-4" />}
            </button>
          ))}
          {canAdd && (
            <button
              type="button"
              data-row
              tabIndex={-1}
              disabled={adding}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(shown.length)}
              onClick={addNew}
              className={cn(
                "flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[15px] font-medium text-brand hover:bg-brand-50",
                active === shown.length && "bg-brand-50 ring-1 ring-brand/30",
              )}
            >
              <Plus className="size-4" />
              {adding ? t("Adding…", "जोड़ रहा…") : t(`Add “${value.trim()}” to ${typeName}`, `“${value.trim()}” ${typeName} में जोड़ें`)}
            </button>
          )}
          {!shown.length && !value.trim() && (
            <p className="px-3 py-3 text-[14px] text-muted">
              {t(`No ${typeName} products yet — type a name to add one.`, `${typeName} में अभी कोई प्रोडक्ट नहीं — नाम लिखकर जोड़ें।`)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
