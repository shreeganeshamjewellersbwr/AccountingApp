"use client";

import Link from "next/link";
import { useLang } from "@/components/lang";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "./ui";

/* ───────────── keyboard for a row of choices (Type, Sold by, Purity…) ───────────── */

const FOCUSABLE = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href]';

/** the next field after this element, like Tab would go */
export function focusNextField(after: Element) {
  const all = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.offsetParent !== null && el.tabIndex >= 0 && !after.contains(el),
  );
  const next = all.find((el) => after.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
  next?.focus();
}

/**
 * onKeyDown for a group of choice buttons: ← → ↑ ↓ move between them, Enter chooses the one in
 * focus and goes on to the next field (Space chooses and stays). The mouse is not needed.
 */
export function choiceKeys(e: KeyboardEvent<HTMLElement>) {
  const group = e.currentTarget;
  const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>("button:not([disabled])"));
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
  if (step) {
    e.preventDefault();
    buttons[(at + step + buttons.length) % buttons.length].focus();
  } else if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    buttons[e.key === "Home" ? 0 : buttons.length - 1].focus();
  } else if (e.key === "Enter") {
    e.preventDefault();
    buttons[at].click();
    // after the page has updated (choosing can show new fields)
    setTimeout(() => focusNextField(group), 0);
  }
}

/* ───────────── Dialog: native <dialog>, bottom sheet on phones ───────────── */

export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // the route may be hidden (kept mounted) on navigation: close the dialog then
  useLayoutEffect(() => {
    const d = ref.current;
    return () => d?.close();
  }, []);

  const width = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" }[size];

  return (
    <dialog
      ref={ref}
      onClose={() => {
        // the close event is async: ignore a stale one when the dialog has been re-opened since
        // (React dev Strict Mode re-runs the mount effects of a dialog that mounts open)
        if (!ref.current?.open) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl border border-line bg-surface p-0 text-ink shadow-[var(--shadow-lift)] open:flex open:flex-col open:animate-sheet-up",
        "sm:m-auto sm:rounded-3xl",
        width,
      )}
    >
      {open && (
        <>
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4">
            <div className="min-w-0">
              <h2 className="font-display text-[19px] font-semibold">{title}</h2>
              {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-1 rounded-full p-1.5 text-muted transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && (
            <div className="pb-safe flex flex-wrap justify-end gap-2 border-t border-line bg-surface-2 px-5 pt-3">
              {footer}
            </div>
          )}
        </>
      )}
    </dialog>
  );
}

/* ───────────── Sub navigation inside a tab (link based) ───────────── */

/** section tabs; each item carries its English and Hindi label */
export function SubNav({ items }: { items: readonly { href: string; en: string; hi: string; exact?: boolean }[] }) {
  const pathname = usePathname();
  const lang = useLang();
  return (
    <nav className="scrollbar-none -mx-4 mb-5 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="flex gap-1 rounded-2xl border border-line bg-surface p-1 shadow-[var(--shadow-soft)]">
        {items.map((it) => {
          const active = it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(it.href + "/");
          return (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                "rounded-xl px-3.5 py-2 text-[13.5px] font-medium whitespace-nowrap transition-all",
                active ? "bg-ink text-white shadow-sm" : "text-ink-2 hover:bg-ink/5 hover:text-ink",
              )}
            >
              {lang === "hi" ? it.hi : it.en}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/* ───────────── Segmented control ───────────── */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="radiogroup"
      onKeyDown={choiceKeys}
      className={cn("inline-flex rounded-xl border border-line bg-surface-2 p-0.5", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-[10px] font-medium whitespace-nowrap transition-all",
            size === "sm" ? "px-2.5 py-1 text-[12.5px]" : "px-3.5 py-1.5 text-[13.5px]",
            value === o.value ? "bg-surface text-ink shadow-[0_1px_3px_rgb(0_0_0/0.1)] ring-1 ring-line" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ───────────── Chip (selectable pill) ───────────── */

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "num rounded-full border px-3 py-1.5 text-[13.5px] font-medium whitespace-nowrap transition-all",
        active
          ? "border-brand bg-brand text-white shadow-[0_4px_12px_-6px_rgb(30_37_89/0.8)]"
          : "border-line-strong bg-surface text-ink-2 hover:border-ink/30 hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}
