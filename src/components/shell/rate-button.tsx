"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { recentRates, setRate } from "@/app/actions/rates";
import { Dialog } from "@/components/client-ui";
import { useT } from "@/components/lang";
import { useLiveSilver } from "@/components/live-silver";
import { AffixInput, Button, Field, Input, cn } from "@/components/ui";
import { perGram } from "@/lib/calc";
import { fmtDate, rs, rsPlain } from "@/lib/format";
import type { RateInfo } from "@/server/settings";

export function RateButton({ rate, isOwner, compact }: { rate: RateInfo; isOwner: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  const missing = rate.rateKg <= 0;
  const t = useT();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpenCount((n) => n + 1);
          setOpen(true);
        }}
        className={cn(
          "group flex items-center gap-2.5 rounded-2xl border px-3 py-1.5 text-left transition-all hover:shadow-[var(--shadow-soft)]",
          missing
            ? "border-warn/40 bg-warn-50 text-warn"
            : rate.stale
              ? "border-warn/35 silver-sheen"
              : "border-line-strong silver-sheen",
        )}
      >
        <span className="relative flex size-2">
          <span
            className={cn(
              "absolute inline-flex size-full rounded-full opacity-60",
              missing || rate.stale ? "animate-ping bg-warn" : "bg-success",
            )}
          />
          <span className={cn("relative inline-flex size-2 rounded-full", missing || rate.stale ? "bg-warn" : "bg-success")} />
        </span>
        {missing ? (
          <span className="text-[13px] font-semibold">{t("Set today’s silver rate", "आज का चाँदी भाव डालें")}</span>
        ) : (
          <span className="flex flex-col leading-tight">
            <span className="text-[10.5px] font-medium tracking-wide text-muted">
              {rate.stale ? `${t("Old rate", "पुराना भाव")} · ${fmtDate(rate.rateDate)}` : t("Shop rate today", "आज का दुकान भाव")}
            </span>
            <span className="num text-[14.5px] font-semibold text-ink">
              {rs(rate.rateKg)}
              <span className="text-[11px] font-normal text-muted">/kg</span>
              {!compact && (
                <span className="ml-1.5 hidden text-[12px] font-normal text-ink-2 sm:inline">· ₹{perGram(rate.rateKg)}/g</span>
              )}
            </span>
          </span>
        )}
      </button>
      <RateDialog key={openCount} open={open} onClose={() => setOpen(false)} rate={rate} isOwner={isOwner} />
    </>
  );
}

/** a button that opens the rate dialog already filled with `kg` (e.g. the live market price) */
export function UseRateButton({
  rate,
  isOwner,
  kg,
  children,
  className,
  variant = "primary",
}: {
  rate: RateInfo;
  isOwner: boolean;
  kg?: number;
  children: React.ReactNode;
  className?: string;
  variant?: "primary" | "outline" | "soft";
}) {
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  return (
    <>
      <Button
        variant={variant}
        className={className}
        onClick={() => {
          setOpenCount((n) => n + 1);
          setOpen(true);
        }}
      >
        {children}
      </Button>
      <RateDialog key={openCount} open={open} onClose={() => setOpen(false)} rate={rate} isOwner={isOwner} initialKg={kg} />
    </>
  );
}

function RateDialog({
  open,
  onClose,
  rate,
  isOwner,
  initialKg,
}: {
  open: boolean;
  onClose: () => void;
  rate: RateInfo;
  isOwner: boolean;
  initialKg?: number;
}) {
  const router = useRouter();
  const t = useT();
  const live = useLiveSilver();
  const liveKg = live?.ok ? Math.round(live.indiaKg / 100) * 100 : 0;
  const [value, setValue] = useState(
    initialKg ? String(initialKg) : rate.stale || rate.rateKg <= 0 ? "" : String(rate.rateKg),
  );
  const [date, setDate] = useState(rate.today);
  const [history, setHistory] = useState<{ rateDate: string; rateKg: number }[] | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    let alive = true;
    recentRates()
      .then((h) => alive && setHistory(h))
      .catch(() => alive && setHistory([]));
    return () => {
      alive = false;
    };
  }, [open]);

  const kg = Number(value) || 0;

  function save() {
    start(async () => {
      const res = await setRate({ rateKg: kg, rateDate: date });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(t(`Rate saved: ${rs(kg)}/kg`, `भाव सेव हुआ: ${rs(kg)}/kg`));
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("Today’s shop rate", "आज का दुकान भाव")}
      subtitle={t("Pure (999) silver, ₹ per kg. Every price and bill is worked out from this.", "शुद्ध (999) चाँदी, ₹ प्रति किलो। सभी कीमतें और बिल इसी से बनते हैं।")}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("Cancel", "रद्द")}
          </Button>
          <Button onClick={save} disabled={pending || kg < 1000}>
            {pending ? t("Saving…", "सेव हो रहा…") : t("Save rate", "भाव सेव करें")}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (kg >= 1000) save();
        }}
        className="space-y-4"
      >
        <Field
          label={t("Rate ₹ / kg", "भाव ₹ / किलो")}
          hint={kg > 0 ? t(`= ₹${perGram(kg)} per gram`, `= ₹${perGram(kg)} प्रति ग्राम`) : t("e.g. 95000", "जैसे 95000")}
        >
          <AffixInput
            prefix="₹"
            suffix="/kg"
            inputMode="decimal"
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ""))}
            className="h-13 text-[22px] font-semibold"
            placeholder="95000"
          />
        </Field>
        {liveKg > 0 && (
          <button
            type="button"
            onClick={() => setValue(String(liveKg))}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-success/25 bg-success-50 px-4 py-3 text-left transition-colors hover:border-success/50"
          >
            <span>
              <span className="block text-[13px] font-semibold text-success">{t("Live market price", "लाइव बाज़ार भाव")}</span>
              <span className="num text-[18px] font-semibold text-ink">{rs(liveKg)}</span>
              <span className="text-[13px] text-muted">/kg</span>
            </span>
            <span className="rounded-xl bg-surface px-3 py-2 text-[14px] font-medium text-success shadow-sm">{t("Use this", "यही लें")}</span>
          </button>
        )}
        {isOwner && (
          <Field label={t("Date", "तारीख")} hint={t("To correct a past date’s rate", "पुरानी तारीख का भाव सुधारने के लिए")}>
            <Input type="date" value={date} max={rate.today} onChange={(e) => setDate(e.target.value)} />
          </Field>
        )}
      </form>
      <div className="mt-5">
        <div className="mb-2 text-[12.5px] font-medium text-muted">{t("Recent rates", "पिछले भाव")}</div>
        <div className="divide-y divide-line rounded-2xl border border-line">
          {history === null && <div className="px-3 py-3 text-[13px] text-muted">{t("Loading…", "लोड हो रहा…")}</div>}
          {history?.length === 0 && <div className="px-3 py-3 text-[13px] text-muted">{t("No rates yet.", "अभी कोई भाव नहीं।")}</div>}
          {history?.map((h, i) => {
            const prev = history[i + 1];
            const diff = prev ? h.rateKg - prev.rateKg : 0;
            return (
              <button
                type="button"
                key={h.rateDate}
                onClick={() => setValue(String(h.rateKg))}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left hover:bg-surface-2"
              >
                <span className="text-[13.5px] text-ink-2">{fmtDate(h.rateDate)}</span>
                <span className="num flex items-center gap-2 text-[14px] font-medium">
                  {diff !== 0 && (
                    <span className={cn("text-[11.5px]", diff > 0 ? "text-success" : "text-danger")}>
                      {diff > 0 ? "▲" : "▼"} {rsPlain(Math.abs(diff))}
                    </span>
                  )}
                  {rs(h.rateKg)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}
