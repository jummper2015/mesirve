import { getTranslations } from "next-intl/server";

export default async function CatalogLoading() {
  const t = await getTranslations("common");

  return (
    <main
      aria-busy="true"
      aria-live="polite"
      className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14"
    >
      <span className="sr-only">{t("loading")}</span>

      <div className="h-6 w-32 animate-pulse rounded-full bg-line/70" />
      <div className="mt-5 h-11 w-full max-w-lg animate-pulse rounded-xl bg-line/70 sm:h-14" />
      <div className="mt-4 h-4 w-full max-w-md animate-pulse rounded-full bg-line/60" />

      <div className="mt-8 h-12 w-full max-w-xl animate-pulse rounded-full bg-line/60" />

      <div className="mt-6 flex flex-wrap gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-9 w-24 animate-pulse rounded-full bg-line/60"
          />
        ))}
      </div>

      <div className="mt-8 h-4 w-32 animate-pulse rounded-full bg-line/60" />

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-card border border-line bg-surface"
          >
            <div className="aspect-[4/3] animate-pulse bg-line/60" />
            <div className="space-y-3 p-5">
              <div className="h-4 w-2/3 animate-pulse rounded-full bg-line/70" />
              <div className="h-3 w-full animate-pulse rounded-full bg-line/50" />
              <div className="mt-5 h-9 w-28 animate-pulse rounded-full bg-line/70" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
