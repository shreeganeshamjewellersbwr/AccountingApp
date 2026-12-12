"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GripVertical, Minus, TrendingDown, TrendingUp, WifiOff } from "lucide-react";
import { cn } from "@/components/ui";
import { useT } from "@/components/lang";
import { rs, rs2 } from "@/lib/format";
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
        "no-print fixed z-40 cursor-grab touch-none rounded-2xl border border-line bg-surface shadow-[var(--shadow-lift)] select-none active:cursor-grabbing",
        "transition-[background-color,box-shadow] duration-700",
        flash === "up" && "bg-success-50",
        flash === "down" && "bg-danger-50",
        open ? "w-72 p-3.5" : "px-3 py-2",
      )}
    >
      <div className="flex items-center gap-2.5">
        <GripVertical className="-ml-1 size-4 shrink-0 text-muted/60" aria-hidden />
        {ok ? <LiveDot /> : <WifiOff className="size-4 shrink-0 text-muted" />}
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-[10.5px] font-semibold tracking-wide text-success uppercase">{t("Silver live", "चाँदी लाइव")}</span>
          {ok ? (
            <span className="num flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-[15.5px] font-semibold text-ink">
                {rs(ok.indiaKg)}
                <span className="text-[11px] font-normal text-muted">/kg</span>
              </span>
              <span className="text-[12.5px] font-medium text-ink-2">
                {rs2(ok.indiaKg / 1000)}
                <span className="text-[11px] font-normal text-muted">/g</span>
              </span>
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
            <span>{rs2(ok.indiaKg / 1000)}</span>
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
          {ok.prevCloseKg ? (
            <div className="num flex justify-between">
              <span className="text-muted">{t("Yesterday", "कल")}</span>
              <span>{rs(ok.prevCloseKg)}</span>
            </div>
          ) : null}
          <p className="pt-1.5 text-[12px] leading-snug text-muted">
            {t(
              `World silver price in ₹, plus ${ok.duty}% import duty. Updated ${ago}.`,
              `दुनिया का चाँदी भाव ₹ में, ${ok.duty}% इम्पोर्ट ड्यूटी जोड़कर। ${ago} अपडेट।`,
            )}
          </p>
        </div>
      )}
    </div>
  );
}
