import { Gem } from "lucide-react";
import { cn } from "./ui";

export function ItemThumb({ src, size = 56, className }: { src?: string | null; size?: number; className?: string }) {
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2", className)}
      style={{ width: size, height: size }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Gem className="text-line-strong" style={{ width: size * 0.38, height: size * 0.38 }} strokeWidth={1.4} />
      )}
    </span>
  );
}
