import type { Metadata } from "next";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { CatalogSearchForm } from "@/components/catalog/catalog-search-form";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { ItemCard } from "@/components/catalog/item-card";
import { RecentSearches } from "@/components/catalog/recent-searches";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCatalog, getCategories } from "@/lib/queries";
import { localeAlternates, localePath } from "@/lib/site";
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
  const popularTerms = t.raw("popularTerms") as string[];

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

      <Link
        href="/combos"
        className="mt-6 flex items-center justify-between gap-4 rounded-card bg-ink px-5 py-4 text-cream transition-colors hover:bg-ink/90"
      >
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-brand">
            {t("combosEyebrow")}
          </p>
          <p className="mt-1 text-[13px] font-medium text-cream/85">
            {t("combosBody")}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-brand">
          {t("combosCta")}
          <ArrowRight className="size-3.5" />
        </span>
      </Link>

      <CatalogSearchForm
        action={localePath(locale, "/catalogo")}
        query={query}
        category={category}
        placeholder={t("searchPlaceholder")}
        label={t("searchLabel")}
        buttonLabel={t("searchButton")}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
        <span className="font-medium">{t("popularSearches")}</span>
        {popularTerms.map((term) => (
          <Link
            key={term}
            href={catalogHref({ query: term })}
            className="rounded-full border border-line bg-surface px-2.5 py-1 transition-colors hover:text-ink"
          >
            {term}
          </Link>
        ))}
      </div>

      <RecentSearches label={t("recentSearches")} />

      <nav
        aria-label={t("categories")}
        className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        <Link
          href={catalogHref({ query })}
          className={cn(
            chipStyles,
            "shrink-0 gap-1.5",
            category ? chipIdle : chipActive,
          )}
        >
          <LayoutGrid className="size-4" strokeWidth={1.8} />
          {t("all")}
        </Link>
        {categories.map((item) => (
          <Link
            key={item.slug}
            href={catalogHref({ category: item.slug, query })}
            className={cn(
              chipStyles,
              "shrink-0 gap-1.5",
              category === item.slug ? chipActive : chipIdle,
            )}
          >
            <CategoryIcon icon={item.icon} className="size-4" />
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
