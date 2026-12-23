"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartColumn, Gem, House, ReceiptText, ScanBarcode, Settings, Wallet } from "lucide-react";
import { cn } from "@/components/ui";
import { useLang } from "@/components/lang";

export const NAV = [
  { href: "/", en: "Home", hi: "होम", icon: House },
  { href: "/billing", en: "Billing", hi: "बिल", icon: ReceiptText },
  { href: "/goods", en: "Stock", hi: "माल", icon: Gem },
  { href: "/barcode", en: "Tags", hi: "टैग", icon: ScanBarcode },
  { href: "/reports", en: "Reports", hi: "रिपोर्ट", icon: ChartColumn, owner: true },
] as const;

/** staff do not see Reports and Expenses */
const forRole = <T extends { href: string }>(list: readonly T[], owner: boolean) =>
  list.filter((n) => owner || !("owner" in n && n.owner));

function useActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
}

/** desktop: tabs in the navy top bar */
export function TopNav({ owner }: { owner: boolean }) {
  const isActive = useActive();
  return <TopNavLinks isActive={isActive} owner={owner} />;
}

export function TopNavFallback({ owner }: { owner: boolean }) {
  return <TopNavLinks isActive={() => false} owner={owner} />;
}

const TOP = [...NAV, { href: "/expenses", en: "Expenses", hi: "खर्च", icon: Wallet, owner: true }, { href: "/settings", en: "Settings", hi: "सेटिंग", icon: Settings }] as const;

function TopNavLinks({ isActive, owner }: { isActive: (href: string) => boolean; owner: boolean }) {
  const lang = useLang();
  return (
    <nav className="flex items-center gap-1" aria-label={lang === "hi" ? "मुख्य मेन्यू" : "Main menu"}>
      {forRole(TOP, owner).map(({ href, en, hi }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative rounded-lg px-3 py-2 text-[15px] font-medium transition-colors xl:px-3.5",
              active ? "bg-white/12 text-white" : "text-white/70 hover:bg-white/8 hover:text-white",
            )}
          >
            {lang === "hi" ? hi : en}
            {active && <span className="absolute inset-x-3 -bottom-[13px] h-[3px] rounded-full bg-white" />}
          </Link>
        );
      })}
    </nav>
  );
}

/** phone bottom tab bar */
export function BottomNav({ owner }: { owner: boolean }) {
  const isActive = useActive();
  return <BottomNavLinks isActive={isActive} owner={owner} />;
}

export function BottomNavFallback({ owner }: { owner: boolean }) {
  return <BottomNavLinks isActive={() => false} owner={owner} />;
}

function BottomNavLinks({ isActive, owner }: { isActive: (href: string) => boolean; owner: boolean }) {
  const lang = useLang();
  return (
    <nav className={cn("pb-safe grid px-1 pt-1.5", owner ? "grid-cols-5" : "grid-cols-4")}>
      {forRole(NAV, owner).map(({ href, en, hi, icon: Icon }) => {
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
