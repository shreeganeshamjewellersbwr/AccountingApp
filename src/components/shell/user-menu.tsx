"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { logout } from "@/app/login/actions";
import { useLang } from "@/components/lang";
import { cn } from "@/components/ui";
import { LanguageToggle } from "./language-toggle";

/** desktop top bar: the signed-in person, with language and log out in a small menu */
export function UserMenu({ name, isOwner }: { name: string; isOwner: boolean }) {
  const hi = useLang() === "hi";
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // close on a click outside or Esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const role = isOwner ? (hi ? "मालिक" : "Owner") : hi ? "स्टाफ़" : "Staff";
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        className="flex items-center gap-2 rounded-xl border border-white/15 py-1 pr-2 pl-1 text-white transition-colors hover:bg-white/10"
      >
        <span className="flex size-8 items-center justify-center rounded-lg bg-white/15 font-display text-[15px] font-semibold">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden max-w-[10rem] truncate text-[14px] font-medium xl:inline">{name}</span>
        <ChevronDown className={cn("size-4 text-white/70 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute top-[calc(100%+10px)] right-0 z-50 w-64 rounded-2xl border border-line bg-surface p-3 text-ink shadow-[var(--shadow-lift)]">
          <div className="px-1 pb-3">
            <div className="truncate text-[15px] font-semibold">{name}</div>
            <div className="text-[12.5px] text-muted">{role}</div>
          </div>
          <div className="mb-1 px-1 text-[12px] font-medium text-muted">{hi ? "भाषा" : "Language"}</div>
          <LanguageToggle />
          <form action={logout} className="mt-3 border-t border-line pt-2">
            <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-[14px] text-ink-2 hover:bg-ink/5 hover:text-ink">
              <LogOut className="size-4" /> {hi ? "लॉग आउट" : "Log out"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
