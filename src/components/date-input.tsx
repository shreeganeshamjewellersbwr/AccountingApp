"use client";

import { useRef } from "react";
import { CalendarDays } from "lucide-react";
import { useT } from "@/components/lang";
import { dmyToYmd, isYmd, maskDmy, ymdToDmy } from "@/lib/dates";
import { AffixInput } from "./ui";

/**
 * A date typed and shown as DD/MM/YYYY on every computer and phone (the browser's own date box
 * follows the computer's settings). The value is YYYY-MM-DD; while the typed date is not complete
 * or not a real day, onChange gives the text as typed, so check it with isYmd before saving.
 */
export function DateInput({ value, onChange, max, id, label }: { value: string; onChange: (v: string) => void; max?: string; id?: string; label?: string }) {
  const t = useT();
  const native = useRef<HTMLInputElement>(null);
  const type = (text: string) => onChange(dmyToYmd(text) ?? text);
  return (
    <div className="relative">
      <AffixInput
        id={id}
        aria-label={label}
        inputMode="numeric"
        autoComplete="off"
        placeholder="DD/MM/YYYY"
        value={isYmd(value) ? ymdToDmy(value) : value}
        // typing replaces the whole date; a mouse click puts its caret in after focus, so select again after it
        onFocus={(e) => {
          const el = e.target;
          const was = el.value;
          el.select();
          setTimeout(() => el.value === was && el.select(), 0);
        }}
        onChange={(e) => type(maskDmy(e.target.value))}
        onBlur={(e) => {
          // 23/12/26 is 2026
          const short = /^(\d\d\/\d\d\/)(\d\d)$/.exec(e.target.value);
          if (short) type(`${short[1]}20${short[2]}`);
        }}
        className="pr-12 max-sm:pr-7.5 max-sm:pl-2 max-sm:tracking-tight"
      />
      <button
        type="button"
        onClick={() => native.current?.showPicker?.()}
        aria-label={t("Open calendar", "कैलेंडर खोलें")}
        className="absolute inset-y-0 right-0 flex w-11 max-sm:w-8 items-center justify-center rounded-r-xl text-muted hover:text-brand"
      >
        <CalendarDays className="size-4.5" />
      </button>
      {/* only its calendar is used */}
      <input
        ref={native}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={isYmd(value) ? value : ""}
        max={max}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="pointer-events-none absolute right-0 bottom-0 size-px opacity-0"
      />
    </div>
  );
}
