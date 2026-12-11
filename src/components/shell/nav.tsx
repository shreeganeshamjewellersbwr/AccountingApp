"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartColumn, Gem, House, ReceiptText, ScanBarcode, Settings } from "lucide-react";
import { cn } from "@/components/ui";
import { useLang } from "@/components/lang";

export const NAV = [
  { href: "/", en: "Home", hi: "होम", icon: House },
  { href: "/billing", en: "Billing", hi: "बिल", icon: ReceiptText },
  { href: "/goods", en: "Stock", hi: "माल", icon: Gem },
  { href: "/barcode", en: "Tags", hi: "टैग", icon: ScanBarcode },
  { href: "/reports", en: "Reports", hi: "रिपोर्ट", icon: ChartColumn },
] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
}

/** desktop sidebar links */
export function SideNav() {
  const isActive = useActive();
  return <SideNavLinks isActive={isActive} />;
}

export function SideNavFallback() {
  return <SideNavLinks isActive={() => false} />;
}

function SideNavLinks({ isActive }: { isActive: (href: string) => boolean }) {
  const lang = useLang();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ href, en, hi, icon: Icon }) => {
        const active = isActive(href);
        const label = lang === "hi" ? hi : en;
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "group flex items-center gap-3.5 rounded-xl px-3.5 py-3 transition-all",
              active ? "bg-ink text-white shadow-[0_8px_20px_-12px_rgb(20_24_51/0.8)]" : "text-ink-2 hover:bg-ink/5 hover:text-ink",
            )}
          >
            <Icon className={cn("size-[21px]", active ? "text-gold-50" : "text-muted group-hover:text-ink")} strokeWidth={1.75} />
            <span className="text-[16px] font-medium">{label}</span>
          </Link>
        );
      })}
      <div className="hairline-gold my-3 h-px" />
      <Link
        href="/settings"
        className={cn(
          "flex items-center gap-3.5 rounded-xl px-3.5 py-3 transition-all",
          isActive("/settings") ? "bg-ink text-white" : "text-ink-2 hover:bg-ink/5 hover:text-ink",
        )}
      >
        <Settings className="size-[21px] text-muted" strokeWidth={1.75} />
        <span className="text-[16px] font-medium">{lang === "hi" ? "सेटिंग" : "Settings"}</span>
      </Link>
    </nav>
  );
}

/** phone bottom tab bar */
export function BottomNav() {
  const isActive = useActive();
  return <BottomNavLinks isActive={isActive} />;
}

export function BottomNavFallback() {
  return <BottomNavLinks isActive={() => false} />;
}

function BottomNavLinks({ isActive }: { isActive: (href: string) => boolean }) {
  const lang = useLang();
  return (
    <nav className="pb-safe grid grid-cols-5 px-1 pt-1.5">
      {NAV.map(({ href, en, hi, icon: Icon }) => {
        const label = lang === "hi" ? hi : en;
        const active = isActive(href);
        return (
          <Link key={href} href={href} className="flex flex-col items-center gap-0.5 py-1">
            <span
              className={cn(
                "flex h-8 w-12 items-center justify-center rounded-full transition-all",
                active ? "bg-brand-50 text-brand" : "text-muted",
              )}
            >
              <Icon className="size-[21px]" strokeWidth={active ? 2 : 1.6} />
            </span>
            <span className={cn("text-[12.5px] font-medium", active ? "text-brand" : "text-ink-2")}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
