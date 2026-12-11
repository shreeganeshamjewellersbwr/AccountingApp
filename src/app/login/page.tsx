import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandLogo } from "@/components/shell/brand-mark";
import { Skeleton } from "@/components/ui";
import { loginUsers } from "@/server/users";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

async function LoginPanel({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const [{ users, setupError }, sp] = await Promise.all([loginUsers(), searchParams]);
  const next = typeof sp.next === "string" ? sp.next : "";
  if (setupError) {
    return <p className="rounded-2xl border border-warn/30 bg-warn-50 px-4 py-3 text-[14px] text-warn">{setupError}</p>;
  }
  return <LoginForm users={users} next={next} />;
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#10102a] px-4 py-10">
      {/* the logo's navy, with soft silver rings */}
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[680px] -translate-x-1/2 rounded-full border border-white/[0.06]" />
      <div className="pointer-events-none absolute -top-20 left-1/2 size-[460px] -translate-x-1/2 rounded-full border border-white/[0.08]" />

      <div className="relative w-full max-w-sm animate-fade-up">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandLogo size={190} />
          <h1 className="sr-only">Shree Ganesham Jewellers</h1>
          <p className="mt-2 text-[14px] tracking-wide text-white/60">Silver jewellery · Beawar</p>
        </div>

        <div className="rounded-[28px] border border-line bg-surface p-5 shadow-[var(--shadow-lift)] sm:p-6">
          <Suspense
            fallback={
              <div className="space-y-3">
                <Skeleton className="h-11" />
                <Skeleton className="h-14" />
                <Skeleton className="h-56" />
              </div>
            }
          >
            <LoginPanel searchParams={props.searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
