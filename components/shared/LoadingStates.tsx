import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type TableLoadingStateProps = {
  rows?: number;
  columns?: number;
  className?: string;
};

export function TableLoadingState({
  rows = 5,
  columns = 4,
  className,
}: TableLoadingStateProps) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading table data"
      className={cn("space-y-3", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div
          className="grid gap-4 border-b border-slate-200 bg-slate-50 px-4 py-3"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, index) => (
            <Skeleton key={`header-${index}`} className="h-4 w-3/4" />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={`row-${rowIndex}`}
            className="grid gap-4 border-b border-slate-100 px-4 py-4 last:border-b-0"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: columns }).map((__, columnIndex) => (
              <Skeleton
                key={`cell-${rowIndex}-${columnIndex}`}
                className="h-4 w-full"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

type PageLoadingStateProps = {
  cards?: number;
  className?: string;
};

export function PageLoadingState({
  cards = 4,
  className,
}: PageLoadingStateProps) {
  return (
    <div aria-busy="true" aria-label="Loading page" className={cn("space-y-4", className)}>
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: cards }).map((_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
}
