import { getTranslations } from "next-intl/server";

export default async function ProductLoading() {
  const t = await getTranslations("common");

  return (
    <main
      aria-busy="true"
      aria-live="polite"
      className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-6 sm:px-6 lg:pt-10"
    >
      <span className="sr-only">{t("loading")}</span>

      <div className="h-4 w-32 animate-pulse rounded-full bg-line/70" />

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div>
          <div className="aspect-[4/3] w-full animate-pulse rounded-card bg-line/60" />
          <div className="mt-4 h-3 w-3/4 animate-pulse rounded-full bg-line/50" />
        </div>

        <div>
          <div className="h-7 w-24 animate-pulse rounded-full bg-line/60" />
          <div className="mt-5 h-11 w-4/5 animate-pulse rounded-xl bg-line/70" />
          <div className="mt-4 h-4 w-full animate-pulse rounded-full bg-line/50" />
          <div className="mt-2 h-4 w-5/6 animate-pulse rounded-full bg-line/50" />
          <div className="mt-8 h-24 w-full animate-pulse rounded-card bg-line/50" />
          <div className="mt-5 h-12 w-full animate-pulse rounded-full bg-line/70" />
        </div>
      </div>
    </main>
  );
}
