export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-8">
      <span className="sr-only">Cargando…</span>

      <div>
        <div className="h-3 w-24 animate-pulse rounded-full bg-line/70" />
        <div className="mt-3 h-9 w-64 animate-pulse rounded-xl bg-line/70" />
        <div className="mt-3 h-4 w-full max-w-lg animate-pulse rounded-full bg-line/50" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-card border border-line bg-surface p-5"
          >
            <div className="h-3 w-20 animate-pulse rounded-full bg-line/60" />
            <div className="mt-4 h-8 w-16 animate-pulse rounded-lg bg-line/70" />
            <div className="mt-4 h-3 w-32 animate-pulse rounded-full bg-line/50" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-card border border-line bg-surface">
        <div className="border-b border-line px-5 py-4">
          <div className="h-4 w-40 animate-pulse rounded-full bg-line/70" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-5 py-4">
              <div className="size-10 animate-pulse rounded-lg bg-line/60" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-1/3 animate-pulse rounded-full bg-line/70" />
                <div className="h-3 w-1/2 animate-pulse rounded-full bg-line/50" />
              </div>
              <div className="h-8 w-20 animate-pulse rounded-full bg-line/60" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
