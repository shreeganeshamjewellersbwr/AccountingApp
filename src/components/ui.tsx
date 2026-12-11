import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cn(...parts: unknown[]): string {
  return parts.filter((p): p is string => typeof p === "string" && p !== "").join(" ");
}

/* ───────────────────────── Buttons ───────────────────────── */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "bg-brand text-white shadow-[0_1px_0_rgb(255_255_255/0.15)_inset,0_6px_16px_-8px_rgb(30_37_89/0.7)] hover:bg-brand-700 active:translate-y-px",
  secondary: "bg-ink text-white hover:bg-ink-2 active:translate-y-px",
  outline: "border border-line-strong bg-surface text-ink hover:border-ink/30 hover:bg-surface-2",
  soft: "bg-brand-50 text-brand hover:bg-brand-100",
  ghost: "text-ink-2 hover:bg-ink/5 hover:text-ink",
  danger: "border border-danger/25 bg-danger-50 text-danger hover:bg-danger hover:text-white",
};

const sizes: Record<Size, string> = {
  sm: "h-10 gap-1.5 rounded-xl px-3.5 text-[14px]",
  md: "h-12 gap-2 rounded-xl px-5 text-[15.5px]",
  lg: "h-14 gap-2.5 rounded-2xl px-6 text-[17px]",
  icon: "h-11 w-11 rounded-xl",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center font-medium whitespace-nowrap transition-all duration-150 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
    variants[variant],
    sizes[size],
    extra,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/* ───────────────────────── Surfaces ───────────────────────── */

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-soft)]", className)}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5", className)}>
      <div className="min-w-0">
        <h3 className="text-[16.5px] font-semibold text-ink">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[14px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  // `eyebrow` is still accepted from call sites but not shown: one clear title is easier to read
  void eyebrow;
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 animate-fade-up">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] leading-tight font-semibold text-ink sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[15px] text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** numbered step heading: guides a first-time user through a long screen */
export function StepTitle({
  n,
  title,
  hint,
  action,
  className,
}: {
  n: number;
  title: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 items-start gap-3">
        <span className="num mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-[15px] font-semibold text-white">
          {n}
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-[18.5px] leading-tight font-semibold text-ink">{title}</h3>
          {hint && <p className="mt-1 text-[14px] text-muted">{hint}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/* ───────────────────────── Form fields ───────────────────────── */

const fieldBase =
  "w-full rounded-xl border border-line-strong bg-surface px-3.5 text-[16px] text-ink placeholder:text-muted/70 transition-colors outline-none hover:border-ink/25 focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-surface-2 disabled:text-muted read-only:bg-surface-2";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldBase, "h-12", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldBase, "min-h-20 py-2.5", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        fieldBase,
        "h-12 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%238a8378%22 stroke-width=%222.5%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:12px] bg-[right_14px_center] bg-no-repeat pr-9",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
  htmlFor,
  required,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
  required?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[14.5px] font-medium text-ink">
        {label}
        {required && <span className="ml-0.5 text-brand">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-[13.5px] text-danger">{error}</p>
      ) : hint ? (
        <p className="text-[13.5px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/** input with a unit or prefix glued to the right/left (₹, g, %) */
export function AffixInput({
  prefix,
  suffix,
  className,
  ...props
}: ComponentProps<"input"> & { prefix?: ReactNode; suffix?: ReactNode }) {
  return (
    <div className="relative">
      {prefix && (
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[15px] text-muted">
          {prefix}
        </span>
      )}
      <input className={cn(fieldBase, "num h-12", prefix && "pl-8", suffix && "pr-14", className)} {...props} />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[14px] text-muted">
          {suffix}
        </span>
      )}
    </div>
  );
}

/* ───────────────────────── Small pieces ───────────────────────── */

type Tone = "neutral" | "brand" | "success" | "warn" | "danger" | "gold" | "silver";
const tones: Record<Tone, string> = {
  neutral: "bg-ink/5 text-ink-2 ring-ink/10",
  brand: "bg-brand-50 text-brand ring-brand/15",
  success: "bg-success-50 text-success ring-success/20",
  warn: "bg-warn-50 text-warn ring-warn/20",
  danger: "bg-danger-50 text-danger ring-danger/20",
  gold: "bg-gold-50 text-gold ring-gold/25",
  silver: "bg-silver-50 text-ink-2 ring-silver/30",
};

export function Badge({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-medium whitespace-nowrap ring-1 ring-inset",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "brand" | "success" | "warn" | "danger";
  className?: string;
}) {
  const valueTone =
    tone === "brand"
      ? "text-brand"
      : tone === "success"
        ? "text-success"
        : tone === "warn"
          ? "text-warn"
          : tone === "danger"
            ? "text-danger"
            : "text-ink";
  return (
    <div className={cn("rounded-2xl border border-line bg-surface px-4 py-3.5", className)}>
      <div className="text-[14px] text-ink-2">{label}</div>
      <div className={cn("num mt-1 text-[22px] leading-tight font-semibold sm:text-[24px]", valueTone)}>{value}</div>
      {sub && <div className="num mt-0.5 text-[13px] text-muted">{sub}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  text?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && (
        <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-gold-50 text-gold ring-1 ring-gold/20 [&_svg]:size-6">
          {icon}
        </div>
      )}
      <div className="font-display text-[19px] font-semibold text-ink">{title}</div>
      {text && <p className="mt-1.5 max-w-sm text-[15px] text-ink-2">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-ink/[0.06]", className)} />;
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("hairline-gold h-px w-full", className)} />;
}

/** label · value row used in detail panels and bill breakdowns */
export function Row({
  label,
  value,
  strong,
  muted,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  strong?: boolean;
  muted?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-1.5", className)}>
      <span className={cn("text-[15px]", muted ? "text-muted" : "text-ink-2", strong && "font-semibold text-ink")}>
        {label}
      </span>
      <span className={cn("num text-right text-[15.5px]", strong ? "text-[18px] font-semibold text-ink" : "text-ink")}>
        {value}
      </span>
    </div>
  );
}

export function PageSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="animate-fade-up">
      <Skeleton className="mb-2 h-8 w-48" />
      <Skeleton className="mb-6 h-4 w-72" />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    </div>
  );
}
