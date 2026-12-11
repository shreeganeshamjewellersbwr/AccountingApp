import Link from "next/link";
import { Suspense } from "react";
import { Settings } from "lucide-react";
import { BottomNav, BottomNavFallback, SideNav, SideNavFallback } from "@/components/shell/nav";
import { LanguageToggle } from "@/components/shell/language-toggle";
import { FloatingSilver } from "@/components/live-silver";
import { LangProvider } from "@/components/lang";
import { BrandMark } from "@/components/shell/brand-mark";
import { PageSkeleton, Skeleton } from "@/components/ui";
import { makeT, type T } from "@/lib/i18n";
import { getCurrentUser, type CurrentUser } from "@/server/auth";
import { loadSettings } from "@/server/settings";
import { logout } from "@/app/login/actions";

function Brand({ name, t }: { name: string; t: T }) {
  return (
    <Link href="/" className="flex items-center gap-3">
      <BrandMark />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-display text-[17px] font-semibold text-ink">{name}</span>
        <span className="text-[11.5px] tracking-wide text-muted">{t("Silver · Stock & Billing", "चाँदी · स्टॉक और बिल")}</span>
      </span>
    </Link>
  );
}

function UserSlot({ user, t }: { user: CurrentUser; t: T }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-gold-50 font-display text-[15px] font-semibold text-gold ring-1 ring-gold/25">
          {user.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[14px] font-medium">{user.name}</span>
          <span className="text-[11.5px] text-muted">{user.isOwner ? t("Owner", "मालिक") : t("Staff", "स्टाफ़")}</span>
        </span>
        <form action={logout}>
          <button type="submit" className="rounded-lg px-2 py-1 text-[12px] text-muted hover:bg-ink/5 hover:text-ink">
            {t("Log out", "लॉग आउट")}
          </button>
        </form>
      </div>
      <LanguageToggle className="mt-2.5" />
    </div>
  );
}

/** the app frame; `user` is null while the signed-in user is still loading */
function Frame({
  user,
  shopName,
  t,
  children,
}: {
  user: CurrentUser | null;
  shopName: string;
  t: T;
  children: React.ReactNode;
}) {
  return (
    <div className="app-shell min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      {/* desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface/70 px-4 py-5 backdrop-blur lg:flex">
        <div className="px-1">{user ? <Brand name={shopName} t={t} /> : <Skeleton className="h-10" />}</div>
        <div className="hairline-gold my-5 h-px" />
        {user ? (
          <Suspense fallback={<SideNavFallback />}>
            <SideNav />
          </Suspense>
        ) : (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        )}
        <div className="mt-auto">{user ? <UserSlot user={user} t={t} /> : <Skeleton className="h-24" />}</div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* top bar */}
        <header className="no-print sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
            <div className="min-w-0 lg:hidden">
              <Link href="/" className="flex items-center gap-2.5" aria-label={shopName}>
                <BrandMark size={34} />
                <span className="hidden truncate font-display text-[15.5px] leading-tight font-semibold sm:inline">{user ? shopName : ""}</span>
              </Link>
            </div>
            <div className="hidden lg:block" />
            <div className="flex min-w-0 items-center gap-2">
              <Link
                href="/settings"
                aria-label={t("Settings", "सेटिंग")}
                className="flex size-11 items-center justify-center rounded-2xl border border-line bg-surface text-ink-2 transition-colors hover:text-ink lg:hidden"
              >
                <Settings className="size-5" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </header>

        {user && <FloatingSilver />}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:pt-8 lg:pb-12">{children}</main>

        {/* phone tab bar */}
        <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/92 backdrop-blur-md lg:hidden">
          {user ? (
            <Suspense fallback={<BottomNavFallback />}>
              <BottomNav />
            </Suspense>
          ) : (
            <div className="h-16" />
          )}
        </div>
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
      <Frame user={user} shopName={settings.shopName} t={makeT(lang)}>
        {children}
      </Frame>
    </LangProvider>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense
      fallback={
        <Frame user={null} shopName="" t={makeT("en")}>
          <PageSkeleton />
        </Frame>
      }
    >
      <Shell>{children}</Shell>
    </Suspense>
  );
}
