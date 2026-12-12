"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { setMyLang } from "@/app/actions/settings";
import { useLang } from "@/components/lang";
import { cn } from "@/components/ui";
import { LANG_NAMES, type Lang } from "@/lib/i18n";

/** English / हिन्दी switch for the signed-in user (saved on their account) */
export function LanguageToggle({ className }: { className?: string }) {
  const lang = useLang();
  const [pending, start] = useTransition();

  function pick(next: Lang) {
    if (next === lang || pending) return;
    start(async () => {
      const res = await setMyLang(next);
      if (!res.ok) toast.error(res.error);
    });
  }

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn("grid grid-cols-2 rounded-xl bg-ink/[0.045] p-0.5 text-[12.5px]", pending && "opacity-60", className)}
    >
      {(["en", "hi"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => pick(l)}
          aria-pressed={lang === l}
          // the device's own font draws "हिन्दी" here, so the web Hindi font is only downloaded when Hindi is in use
          style={l === "hi" ? { fontFamily: "system-ui, sans-serif" } : undefined}
          className={cn(
            "rounded-[10px] px-2 py-1 font-medium transition-all",
            lang === l ? "bg-surface text-ink shadow-[0_1px_3px_rgb(20_24_51/0.12)]" : "text-muted hover:text-ink",
          )}
        >
          {LANG_NAMES[l]}
        </button>
      ))}
    </div>
  );
}
