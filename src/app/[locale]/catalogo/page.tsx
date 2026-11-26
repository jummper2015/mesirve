import type { Metadata } from "next";
import { Search } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ItemCard } from "@/components/catalog/item-card";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCatalog, getCategories } from "@/lib/queries";
import { localeAlternates } from "@/lib/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type CatalogSearchParams = {
  q?: string;
  categoria?: string;
};

function catalogHref({
  category,
  query,
}: {
  category?: string;
  query?: string;
}) {
  const params = new URLSearchParams();
  if (category) params.set("categoria", category);
  if (query) params.set("q", query);
  const search = params.toString();
  return search ? `/catalogo?${search}` : "/catalogo";
}

const chipStyles =
  "inline-flex items-center rounded-full border px-4 py-2 text-[13px] font-medium transition-colors";
const chipIdle = "border-line bg-surface text-muted hover:border-ink/20 hover:text-ink";
const chipActive = "border-ink bg-ink text-cream";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<CatalogSearchParams>;
}): Promise<Metadata> {
  const [{ locale }, queryParams] = await Promise.all([params, searchParams]);
  const t = await getTranslations({
    locale: (locale === "en" ? "en" : "es") as Locale,
    namespace: "catalog",
  });

  const query = queryParams.q?.trim() || undefined;
  const category = queryParams.categoria || undefined;
  // Las búsquedas internas no compiten en Google; las categorías sí.
  const canonicalPath = query
    ? "/catalogo"
    : catalogHref({ category });

  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    alternates: localeAlternates(locale, canonicalPath),
    openGraph: {
      title: `${t("title")} · MESIRVE`,
      description: t("subtitle"),
      url: localeAlternates(locale, canonicalPath).canonical,
    },
    ...(query ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const params = await searchParams;
  const query = params.q?.trim() || undefined;
  const category = params.categoria || undefined;

  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("catalog");

  const [items, categories] = await Promise.all([
    getCatalog({ query, category }),
    getCategories(),
  ]);

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="size-1.5 rounded-full bg-brand" />
        {t("eyebrow")}
      </span>

      <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
        {t("title")}
      </h1>

      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
        {t("subtitle")}
      </p>

      <form
        method="get"
        role="search"
        className="mt-8 flex w-full max-w-xl items-center gap-2"
      >
        {category ? (
          <input type="hidden" name="categoria" value={category} />
        ) : null}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
            strokeWidth={2}
            aria-hidden
          />
          <input
            type="search"
            name="q"
            defaultValue={query ?? ""}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            className="h-12 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <button type="submit" className={buttonStyles({ size: "lg" })}>
          {t("searchButton")}
        </button>
      </form>

      <nav
        aria-label={t("categories")}
        className="mt-6 flex flex-wrap gap-2"
      >
        <Link
          href={catalogHref({ query })}
          className={cn(chipStyles, category ? chipIdle : chipActive)}
        >
          {t("all")}
        </Link>
        {categories.map((item) => (
          <Link
            key={item.slug}
            href={catalogHref({ category: item.slug, query })}
            className={cn(
              chipStyles,
              category === item.slug ? chipActive : chipIdle,
            )}
          >
            {item.name[locale]}
          </Link>
        ))}
      </nav>

      <p className="mt-8 text-[13px] font-medium uppercase tracking-wider text-muted">
        {t("results", { count: items.length })}
      </p>

      {items.length > 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              locale={locale}
              href={`/catalogo/${item.slug}`}
            />
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-2xl font-semibold text-ink">
            {t("empty")}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
            {t("emptyBody")}
          </p>
          <Link
            href="/catalogo"
            className={cn(buttonStyles({ variant: "outline" }), "mt-6")}
          >
            {t("clear")}
          </Link>
        </div>
      )}
    </main>
  );
}
