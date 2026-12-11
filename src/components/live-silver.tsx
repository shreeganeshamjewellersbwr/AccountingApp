"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { GripVertical, Info, Minus, TrendingDown, TrendingUp, WifiOff } from "lucide-react";
import { cn } from "@/components/ui";
import { useT } from "@/components/lang";
import { rs } from "@/lib/format";
import type { LiveSilverResult } from "@/server/silver";

/* ───────────── one shared poller for the whole page ───────────── */

const POLL_MS = 30_000;
type State = { data: LiveSilverResult | null; at: number };
let state: State = { data: null, at: 0 };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function poll() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (document.visibilityState === "visible") {
    try {
      const res = await fetch("/api/silver", { cache: "no-store" });
      const data = (await res.json()) as LiveSilverResult;
      // keep showing the last good price through a short network blip
      if (data.ok || !state.data?.ok || Date.now() - state.at > 5 * 60_000) state = { data, at: Date.now() };
    } catch {
      if (!state.data?.ok || Date.now() - state.at > 5 * 60_000) {
        state = { data: { ok: false, error: "offline" }, at: Date.now() };
      }
    }
    listeners.forEach((l) => l());
  }
  if (listeners.size) timer = setTimeout(poll, POLL_MS);
}

function onVisible() {
  if (document.visibilityState === "visible" && Date.now() - state.at > POLL_MS) void poll();
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", onVisible);
    if (Date.now() - state.at > POLL_MS) void poll();
    else timer = setTimeout(poll, POLL_MS - (Date.now() - state.at));
  }
  return () => {
    listeners.delete(l);
    if (!listeners.size) {
      document.removeEventListener("visibilitychange", onVisible);
      if (timer) clearTimeout(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => state;
const SERVER_STATE: State = { data: null, at: 0 };
const getServerSnapshot = () => SERVER_STATE;

/** live market silver, refreshed every 30 s while the page is visible */
export function useLiveSilver() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot).data;
}

/** "12 sec ago", re-rendered every few seconds */
function useAgo(iso: string | undefined) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);
  if (!iso) return "";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 10) return t("just now", "अभी");
  if (s < 60) return t(`${s} sec ago`, `${s} सेकंड पहले`);
  const m = Math.round(s / 60);
  if (m < 60) return t(`${m} min ago`, `${m} मिनट पहले`);
  return t(`${Math.round(m / 60)} hr ago`, `${Math.round(m / 60)} घंटे पहले`);
}

/** briefly tint a number green / red when it moves */
function useFlash(value: number | undefined) {
  const prev = useRef(value);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (value == null || prev.current == null || value === prev.current) {
      prev.current = value;
      return;
    }
    const dir = value > prev.current ? "up" : "down";
    prev.current = value;
    setFlash(dir);
    const id = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(id);
  }, [value]);
  return flash;
}

function LiveDot({ off }: { off?: boolean }) {
  return (
    <span className="relative flex size-2.5 shrink-0">
      {!off && <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />}
      <span className={cn("relative inline-flex size-2.5 rounded-full", off ? "bg-muted" : "bg-success")} />
    </span>
  );
}

/** up / down / flat with an arrow, so the direction never depends on colour alone */
export function Change({ value, pct, size = "md" }: { value: number; pct?: number; size?: "sm" | "md" }) {
  const t = useT();
  const up = value > 0;
  const flat = value === 0;
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "num inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap",
        size === "sm" ? "px-1.5 py-0.5 text-[12px]" : "px-2.5 py-1 text-[14px]",
        flat ? "bg-ink/5 text-ink-2" : up ? "bg-success-50 text-success" : "bg-danger-50 text-danger",
      )}
    >
      <Icon className={size === "sm" ? "size-3.5" : "size-4"} strokeWidth={2.2} />
      <span className="sr-only">{flat ? t("no change", "कोई बदलाव नहीं") : up ? t("up", "बढ़ा") : t("down", "घटा")}</span>
      {flat ? "0" : rs(Math.abs(value))}
      {pct != null && !flat && <span className="font-medium opacity-80">({Math.abs(pct).toFixed(2)}%)</span>}
    </span>
  );
}

/* ───────────── floating price box: draggable, remembers its place ───────────── */

const POS_KEY = "sg:silver-float";
type Pos = { x: number; y: number };
const EDGE = 8;

function clampPos(p: Pos, el: HTMLElement | null): Pos {
  const w = el?.offsetWidth ?? 180;
  const h = el?.offsetHeight ?? 60;
  // keep clear of the phone tab bar at the bottom
  const bottomBar = window.innerWidth < 1024 ? 76 : 0;
  return {
    x: Math.min(Math.max(EDGE, p.x), window.innerWidth - w - EDGE),
    y: Math.min(Math.max(EDGE, p.y), window.innerHeight - h - EDGE - bottomBar),
  };
}

/** small live silver price that floats on the right; drag it anywhere, tap it for more */
export function FloatingSilver() {
  const t = useT();
  const live = useLiveSilver();
  const flash = useFlash(live?.ok ? live.indiaKg : undefined);
  const ago = useAgo(live?.ok ? live.fetchedAt : undefined);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [open, setOpen] = useState(false);

  // first placement: the saved spot, else the right edge (below the top bar on a computer,
  // just above the tab bar on a phone, where it covers nothing important)
  useEffect(() => {
    let p: Pos | null = null;
    try {
      const raw = localStorage.getItem(POS_KEY);
      if (raw) {
        const v = JSON.parse(raw) as Partial<Pos>;
        if (typeof v.x === "number" && typeof v.y === "number") p = { x: v.x, y: v.y };
      }
    } catch {}
    setPos(clampPos(p ?? { x: window.innerWidth, y: window.innerWidth < 1024 ? window.innerHeight : 84 }, ref.current));
    const onResize = () => setPos((q) => (q ? clampPos(q, ref.current) : q));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // opening or closing changes the size: keep it on screen
  useEffect(() => {
    setPos((q) => (q ? clampPos(q, ref.current) : q));
  }, [open, live]);

  function onPointerDown(e: React.PointerEvent) {
    if (!pos || (e.target as HTMLElement).closest("a")) return;
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, sx: e.clientX, sy: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
    d.moved = true;
    setPos(clampPos({ x: e.clientX - d.dx, y: e.clientY - d.dy }, ref.current));
  }
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      setOpen((v) => !v);
      return;
    }
    setPos((q) => {
      if (q) {
        try {
          localStorage.setItem(POS_KEY, JSON.stringify(q));
        } catch {}
      }
      return q;
    });
  }

  const ok = live?.ok ? live : null;

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      aria-label={t("Live silver price — drag to move, tap for details", "लाइव चाँदी भाव — खिसकाने के लिए खींचें, जानकारी के लिए टैप करें")}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setOpen((v) => !v);
        }
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (drag.current = null)}
      style={pos ? { left: pos.x, top: pos.y } : { right: EDGE, top: 84, visibility: "hidden" }}
      className={cn(
        "no-print fixed z-40 cursor-grab touch-none rounded-2xl border border-line bg-surface/95 shadow-[var(--shadow-lift)] backdrop-blur select-none active:cursor-grabbing",
        "transition-[background-color,box-shadow] duration-700",
        flash === "up" && "bg-success-50/95",
        flash === "down" && "bg-danger-50/95",
        open ? "w-64 p-3.5" : "px-3 py-2",
      )}
    >
      <div className="flex items-center gap-2.5">
        <GripVertical className="-ml-1 size-4 shrink-0 text-muted/60" aria-hidden />
        {ok ? <LiveDot /> : <WifiOff className="size-4 shrink-0 text-muted" />}
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-[10.5px] font-semibold tracking-wide text-success uppercase">{t("Silver live", "चाँदी लाइव")}</span>
          {ok ? (
            <span className="num text-[15.5px] font-semibold text-ink">
              {rs(ok.indiaKg)}
              <span className="text-[11px] font-normal text-muted">/kg</span>
            </span>
          ) : (
            <span className="text-[13px] text-muted">{live ? t("Offline", "बंद") : t("Loading…", "लोड हो रहा…")}</span>
          )}
        </span>
        {ok && !open && <Change value={ok.change} size="sm" />}
      </div>

      {open && ok && (
        <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-[13.5px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">{t("Since morning", "सुबह से")}</span>
            <Change value={ok.change} pct={ok.changePct} size="sm" />
          </div>
          <div className="num flex justify-between">
            <span className="text-muted">{t("Per gram", "प्रति ग्राम")}</span>
            <span>{rs(Math.round(ok.indiaKg / 10) / 100)}</span>
          </div>
          <div className="num flex justify-between">
            <span className="text-muted">{t("With 3% GST", "3% GST के साथ")}</span>
            <span>{rs(ok.indiaKgGst)}</span>
          </div>
          <div className="num flex justify-between">
            <span className="text-muted">{t("Today low / high", "आज कम / ज़्यादा")}</span>
            <span>
              {rs(ok.lowKg)} / {rs(ok.highKg)}
            </span>
          </div>
          <div className="flex items-center justify-between pt-1.5 text-[12.5px] text-muted">
            <span>
              {t("Updated", "अपडेट")} {ago}
            </span>
            <Link href="/" className="font-medium text-brand" onClick={() => setOpen(false)}>
              {t("More", "और देखें")} →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

/** the big live price card on the home screen */
export function LiveSilverCard({ action }: { action?: (suggestKg: number) => React.ReactNode }) {
  const t = useT();
  const live = useLiveSilver();
  const flash = useFlash(live?.ok ? live.indiaKg : undefined);
  const ago = useAgo(live?.ok ? live.fetchedAt : undefined);
  const [how, setHow] = useState(false);

  if (!live) {
    return (
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
        <div className="h-4 w-40 animate-pulse rounded bg-ink/[0.06]" />
        <div className="mt-4 h-12 w-64 animate-pulse rounded-xl bg-ink/[0.06]" />
        <div className="mt-4 h-4 w-52 animate-pulse rounded bg-ink/[0.06]" />
      </div>
    );
  }

  if (!live.ok) {
    return (
      <div className="flex items-start gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
        <WifiOff className="mt-0.5 size-6 shrink-0 text-muted" />
        <div>
          <div className="font-display text-[19px] font-semibold">{t("Live market price is not available", "लाइव बाज़ार भाव अभी नहीं मिल रहा")}</div>
          <p className="mt-1 text-[15px] text-ink-2">
            {t(
              "Check the internet connection. It will try again by itself. Your shop rate and bills keep working.",
              "इंटरनेट जाँचें। यह अपने-आप फिर से कोशिश करेगा। आपका दुकान भाव और बिल चलते रहेंगे।",
            )}
          </p>
        </div>
      </div>
    );
  }

  const range = live.highKg - live.lowKg;
  const pos = range > 0 ? ((live.indiaKg - live.lowKg) / range) * 100 : 50;
  const suggest = Math.round(live.indiaKg / 100) * 100;

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-soft)]">
      <div className="silver-sheen p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <LiveDot />
            <span className="text-[13px] font-semibold tracking-wide text-success uppercase">{t("Live", "लाइव")}</span>
            <span className="text-[15px] font-medium text-ink-2">{t("Silver market price (999)", "चाँदी का बाज़ार भाव (999)")}</span>
          </div>
          <span className="text-[13px] text-muted">
            {t("Updated", "अपडेट")} {ago}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
          <div
            className={cn(
              "num -mx-2 rounded-xl px-2 font-display text-[44px] leading-none font-semibold text-ink transition-colors duration-700 sm:text-[52px]",
              flash === "up" && "bg-success-50 text-success",
              flash === "down" && "bg-danger-50 text-danger",
            )}
            aria-live="polite"
          >
            {rs(live.indiaKg)}
            <span className="ml-1 font-sans text-[18px] font-normal text-muted">{t("per kg", "प्रति किलो")}</span>
          </div>
          <div className="flex items-center gap-2 pb-1.5">
            <Change value={live.change} pct={live.changePct} />
            <span className="text-[13.5px] text-muted">{t("since this morning", "आज सुबह से")}</span>
          </div>
        </div>

        <div className="num mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14.5px] text-ink-2">
          <span>
            {rs(Math.round(live.indiaKg / 10) / 100)} <span className="text-muted">{t("per gram", "प्रति ग्राम")}</span>
          </span>
          <span>
            {rs(live.indiaKgGst)} <span className="text-muted">{t("per kg with 3% GST", "प्रति किलो 3% GST के साथ")}</span>
          </span>
          {live.prevCloseKg != null && (
            <span>
              {rs(live.prevCloseKg)} <span className="text-muted">{t("yesterday", "कल")}</span>
            </span>
          )}
        </div>
      </div>

      <div className="border-t border-line px-5 py-4 sm:px-6">
        {/* today's low → high, with where the price is now */}
        <div className="flex items-center gap-3 text-[13.5px]">
          <span className="num w-28 shrink-0">
            <span className="block text-[12px] text-muted">{t("Today low", "आज सबसे कम")}</span>
            {rs(live.lowKg)}
          </span>
          <div className="relative h-2 flex-1 rounded-full bg-ink/[0.07]" aria-hidden>
            <span
              className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-ink shadow"
              style={{ left: `${Math.min(100, Math.max(0, pos))}%` }}
            />
          </div>
          <span className="num w-28 shrink-0 text-right">
            <span className="block text-[12px] text-muted">{t("Today high", "आज सबसे ज़्यादा")}</span>
            {rs(live.highKg)}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setHow((v) => !v)} className="inline-flex items-center gap-1.5 text-[14px] font-medium text-brand">
            <Info className="size-4" /> {how ? t("Hide details", "जानकारी छिपाएँ") : t("Where does this price come from?", "यह भाव कहाँ से आता है?")}
          </button>
          {action?.(suggest)}
        </div>
        {how && (
          <p className="mt-3 rounded-xl bg-surface-2 px-4 py-3 text-[14px] leading-relaxed text-ink-2">
            {t(
              `International silver is $${live.usdOz} per ounce. At ₹${live.usdInr} per dollar that is ${rs(live.intlKg)} per kg. Adding India’s ${live.duty}% import duty gives ${rs(live.indiaKg)} per kg. It refreshes every 30 seconds. The local market in Beawar can differ a little — bills always use the shop rate you set.`,
              `अंतरराष्ट्रीय चाँदी $${live.usdOz} प्रति औंस है। ₹${live.usdInr} प्रति डॉलर से यह ${rs(live.intlKg)} प्रति किलो हुआ। भारत की ${live.duty}% इम्पोर्ट ड्यूटी जोड़कर ${rs(live.indiaKg)} प्रति किलो। हर 30 सेकंड में अपडेट होता है। ब्यावर के बाज़ार भाव में थोड़ा फ़र्क हो सकता है — बिल हमेशा आपके डाले दुकान भाव से बनते हैं।`,
            )}
          </p>
        )}
      </div>
    </div>
  );
}
