"use client";

import { useMemo, useState } from "react";
import { useT } from "@/components/lang";

type Day = { date: string; payable: number; count: number; profit: number | null };

const BAR = "#9e3a50"; // brand maroon, lightened to pass the chart lightness band
const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const compact = (n: number) =>
  n >= 1e7 ? `${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(Math.round(n));
const dayLabel = (d: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(d + "T12:00:00+05:30"));

/** all dates between from and to (inclusive), zero-filled */
function fill(days: Day[], from: string, to: string): Day[] {
  const map = new Map(days.map((d) => [d.date, d]));
  const out: Day[] = [];
  const cur = new Date(from + "T12:00:00Z");
  const end = new Date(to + "T12:00:00Z");
  let guard = 0;
  while (cur <= end && guard++ < 400) {
    const k = cur.toISOString().slice(0, 10);
    out.push(map.get(k) ?? { date: k, payable: 0, count: 0, profit: null });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

/** single-series column chart of daily sales with a per-bar hover tooltip */
export function SalesChart({ days, from, to }: { days: Day[]; from: string; to: string }) {
  const tr = useT();
  const data = useMemo(() => fill(days, from, to), [days, from, to]);
  const [hover, setHover] = useState<number | null>(null);

  const W = 720;
  const H = 220;
  const m = { top: 12, right: 8, bottom: 26, left: 44 };
  const iw = W - m.left - m.right;
  const ih = H - m.top - m.bottom;
  const max = Math.max(1, ...data.map((d) => d.payable));
  const step = niceStep(max / 3);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const slot = iw / data.length;
  const gap = Math.min(2, slot * 0.2);
  const bw = Math.max(1, slot - gap);
  const labelEvery = Math.ceil(data.length / 8);
  const y = (v: number) => m.top + ih - (v / top) * ih;

  if (data.length === 0) return null;
  const h = hover != null ? data[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={tr("Daily sales chart", "रोज़ की बिक्री का चार्ट")} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.left} x2={W - m.right} y1={y(t)} y2={y(t)} stroke="#e8e2d7" strokeWidth={1} />
            <text x={m.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#8a8378" className="num">
              {t === 0 ? "0" : `₹${compact(t)}`}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = m.left + i * slot + gap / 2;
          const bh = (d.payable / top) * ih;
          const r = Math.min(4, bw / 2, bh);
          const yb = m.top + ih;
          return (
            <g key={d.date}>
              {bh > 0 && (
                <path
                  d={`M${x},${yb} V${yb - bh + r} Q${x},${yb - bh} ${x + r},${yb - bh} H${x + bw - r} Q${x + bw},${yb - bh} ${x + bw},${yb - bh + r} V${yb} Z`}
                  fill={BAR}
                  opacity={hover == null || hover === i ? 1 : 0.45}
                />
              )}
              {/* hit target: the whole column, bigger than the bar */}
              <rect x={m.left + i * slot} y={m.top} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              {(i % labelEvery === 0 || i === data.length - 1) && (
                <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="#8a8378">
                  {dayLabel(d.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {h && hover != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 min-w-36 -translate-x-1/2 rounded-xl border border-line bg-surface px-3 py-2 text-[12.5px] shadow-[var(--shadow-lift)]"
          style={{ left: `${((m.left + hover * slot + slot / 2) / W) * 100}%` }}
        >
          <div className="font-medium text-ink">{dayLabel(h.date)}</div>
          <div className="num flex justify-between gap-4 text-ink-2">
            <span>{tr("Sales", "बिक्री")}</span>
            <span className="font-semibold text-ink">₹{inr.format(h.payable)}</span>
          </div>
          <div className="num flex justify-between gap-4 text-ink-2">
            <span>{tr("Bills", "बिल")}</span>
            <span>{h.count}</span>
          </div>
          {h.profit != null && (
            <div className="num flex justify-between gap-4 text-ink-2">
              <span>{tr("Profit", "मुनाफ़ा")}</span>
              <span>₹{inr.format(h.profit)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function niceStep(raw: number) {
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
