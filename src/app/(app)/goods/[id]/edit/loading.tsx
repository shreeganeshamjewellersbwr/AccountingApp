import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Skeleton className="aspect-square" />
        <div className="space-y-4">
          <Skeleton className="h-52" />
          <Skeleton className="h-40" />
        </div>
      </div>
    </div>
  );
}
