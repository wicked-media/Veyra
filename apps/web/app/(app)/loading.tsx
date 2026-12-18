export default function Loading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-3">
        <div className="h-6 w-28 animate-pulse rounded-full bg-ink/[0.06]" />
        <div className="h-11 w-72 animate-pulse rounded-2xl bg-ink/[0.06]" />
        <div className="h-3 w-96 max-w-full animate-pulse rounded-full bg-ink/[0.04]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="h-[148px] animate-pulse rounded-[1.85rem] bg-ink/[0.05] p-1.5 ring-1 ring-ink/[0.04] dark:bg-white/[0.05]"
          >
            <div className="h-full rounded-[calc(1.85rem-0.375rem)] bg-surface" />
          </div>
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-[1.85rem] bg-ink/[0.05] p-1.5 ring-1 ring-ink/[0.04] dark:bg-white/[0.05]">
        <div className="h-full rounded-[calc(1.85rem-0.375rem)] bg-surface" />
      </div>
    </div>
  );
}
