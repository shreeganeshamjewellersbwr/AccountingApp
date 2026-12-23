import Link from "next/link";
import { Suspense } from "react";
import { Settings } from "lucide-react";
import { BottomNav, BottomNavFallback, TopNav, TopNavFallback } from "@/components/shell/nav";
import { UserMenu } from "@/components/shell/user-menu";
import { LangProvider } from "@/components/lang";
import { RegistryProvider } from "@/components/registry-provider";
import { allSegments, purityOptions } from "@/lib/segments";
import { BrandMark } from "@/components/shell/brand-mark";
import { PageSkeleton, Skeleton } from "@/components/ui";
import { makeT, type T } from "@/lib/i18n";
import { getCurrentUser, type CurrentUser } from "@/server/auth";
import { loadSettings } from "@/server/settings";

/** desktop: shop name in small capitals with the address under it, on the navy bar */
function TopBrand({ name, address }: { name: string; address: string }) {
  return (
    <Link href="/" className="flex min-w-0 items-center gap-3">
      <BrandMark size={38} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-display text-[17px] font-semibold tracking-wide text-white [font-variant-caps:small-caps]">{name}</span>
        {address && <span className="max-w-[22rem] truncate text-[11.5px] text-white/60">{address}</span>}
      </span>
    </Link>
  );
}

/** the app frame; `user` is null while the signed-in user is still loading */
function Frame({
  user,
  shopName,
  address,
  t,
  children,
}: {
  user: CurrentUser | null;
  shopName: string;
  address: string;
  t: T;
  children: React.ReactNode;
}) {
  return (
    <div className="app-shell flex min-h-dvh min-w-0 flex-col">
      {/* computers: one navy bar with the shop, the tabs and the user menu */}
      {/* z-50: the user menu opens above the floating silver box (z-40) */}
      <header className="no-print sticky top-0 z-50 hidden border-b border-brand-700 bg-brand lg:block">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
          {user ? <TopBrand name={shopName} address={address} /> : <Skeleton className="h-10 w-64 bg-white/10" />}
          <div className="flex flex-1 justify-center">
            {user ? (
              <Suspense fallback={<TopNavFallback owner={user.isOwner} />}>
                <TopNav owner={user.isOwner} />
              </Suspense>
            ) : null}
          </div>
          {user ? <UserMenu name={user.name} isOwner={user.isOwner} /> : <div className="size-10" />}
        </div>
      </header>

      {/* phones: light bar with the logo and Settings; tabs are at the bottom */}
      <header className="no-print sticky top-0 z-30 border-b border-line/80 bg-canvas lg:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={shopName}>
            <BrandMark size={34} />
            <span className="hidden truncate font-display text-[15.5px] leading-tight font-semibold sm:inline">{user ? shopName : ""}</span>
          </Link>
          <Link
            href="/settings"
            aria-label={t("Settings", "सेटिंग")}
            className="flex size-11 items-center justify-center rounded-2xl border border-line bg-surface text-ink-2 transition-colors hover:text-ink"
          >
            <Settings className="size-5" strokeWidth={1.75} />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:pt-8 lg:pb-12">{children}</main>

      {/* phone tab bar */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface lg:hidden">
        {user ? (
          <Suspense fallback={<BottomNavFallback owner={user.isOwner} />}>
            <BottomNav owner={user.isOwner} />
          </Suspense>
        ) : (
          <div className="h-16" />
        )}
      </div>
    </div>
  );
}

/** reads the signed-in user once, then renders everything in their language */
async function Shell({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([getCurrentUser(), loadSettings()]);
  const lang = user?.lang ?? "en";
  return (
    <LangProvider lang={lang}>
      <RegistryProvider segments={allSegments()} purity={purityOptions()}>
        <Frame user={user} shopName={settings.shopName} address={settings.address} t={makeT(lang)}>
          {children}
        </Frame>
      </RegistryProvider>
    </LangProvider>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense
      fallback={
        <Frame user={null} shopName="" address="" t={makeT("en")}>
          <PageSkeleton />
        </Frame>
      }
    >
      <Shell>{children}</Shell>
    </Suspense>
  );
}
