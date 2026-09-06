export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded bg-hairline-soft ${className}`} aria-hidden="true" />
  );
}

/** A stack of skeleton lines, for a list-shaped area that is still loading. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="mt-6 flex flex-col gap-4" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_v, i) => (
        <div key={i} className="flex items-center justify-between">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-12" />
        </div>
      ))}
    </div>
  );
}
