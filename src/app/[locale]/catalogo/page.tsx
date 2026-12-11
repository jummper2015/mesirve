import type { Metadata } from "next";
import { ArrowRight, ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CatalogSearchForm } from "@/components/catalog/catalog-search-form";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { ItemCard } from "@/components/catalog/item-card";
import { RatingStars } from "@/components/catalog/rating-stars";
import { RecentSearches } from "@/components/catalog/recent-searches";
import { buttonStyles } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  getCatalogPage,
  getCategories,
  getCategoryBySlug,
} from "@/lib/queries";
import { localeAlternates, localePath } from "@/lib/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type CatalogSearchParams = {
  q?: string;
  categoria?: string;
  pagina?: string;
};

const PAGE_SIZE = 24;

function catalogHref({
  category,
  query,
  page,
}: {
  category?: string;
  query?: string;
  page?: number;
}) {
  const params = new URLSearchParams();
  if (category) params.set("categoria", category);
  if (query) params.set("q", query);
  if (page && page > 1) params.set("pagina", String(page));
  const search = params.toString();
  return search ? `/catalogo?${search}` : "/catalogo";
}

function pageItems(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const items: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) items.push("ellipsis");
  for (let page = start; page <= end; page += 1) items.push(page);
  if (end < total - 1) items.push("ellipsis");
  items.push(total);

  return items;
}

const chipStyles =
  "inline-flex items-center rounded-full border px-4 py-2 text-[13px] font-medium transition-colors";
const chipIdle = "border-line bg-surface text-muted hover:border-ink/20 hover:text-ink";
const chipActive = "border-ink bg-ink text-cream";

function monogram(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function categoryIntro({
  description,
  name,
  locale,
}: {
  description: string;
  name: string;
  locale: Locale;
}) {
  if (description.trim()) return description.trim();
  return locale === "es"
    ? `Selección de ${name.toLowerCase()} con entrega en Granma.`
    : `A selection of ${name.toLowerCase()}, delivered in Granma.`;
}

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
  const language = (locale === "en" ? "en" : "es") as Locale;
  const categoryDetail = category ? await getCategoryBySlug(category) : null;

  // Las búsquedas internas no compiten en Google; las categorías sí.
  const canonicalPath = query
    ? "/catalogo"
    : catalogHref({ category });

  const title = categoryDetail
    ? `${categoryDetail.name[language]} · MESIRVE`
    : `${t("title")} · MESIRVE`;
  const description = categoryDetail
    ? categoryIntro({
        description: categoryDetail.description[language],
        name: categoryDetail.name[language],
        locale: language,
      })
    : t("subtitle");

  return {
    title,
    description,
    alternates: localeAlternates(locale, canonicalPath),
    openGraph: {
      title,
      description,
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
  const requestedPage = Math.max(Math.trunc(Number(params.pagina) || 1), 1);

  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("catalog");
  const popularTerms = t.raw("popularTerms") as string[];

  const [catalogPage, categories, categoryDetail] = await Promise.all([
    getCatalogPage({
      query,
      category,
      page: requestedPage,
      pageSize: PAGE_SIZE,
    }),
    getCategories(),
    category ? getCategoryBySlug(category) : Promise.resolve(null),
  ]);

  if (category && !categoryDetail) notFound();

  const { items, total, page: currentPage, totalPages } = catalogPage;
  const pageNumbers = pageItems(currentPage, totalPages);

  const categoryDescription = categoryDetail
    ? categoryIntro({
        description: categoryDetail.description[locale],
        name: categoryDetail.name[locale],
        locale,
      })
    : null;

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:pt-14">
      {categoryDetail ? (
        <section className="relative isolate overflow-hidden rounded-card border border-line bg-ink text-cream">
          <DishImage
            imageUrl={categoryDetail.coverImageUrl}
            alt={categoryDetail.name[locale]}
            tint="from-[#3b2a20] to-[#14110F]"
            monogram={monogram(categoryDetail.name[locale])}
            priority
            className="absolute inset-0 h-full w-full rounded-none opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-ink/10" />
          <div className="relative flex min-h-[300px] flex-col justify-end p-5 sm:min-h-[380px] sm:p-8 lg:min-h-[420px]">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cream/20 bg-ink/30 px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-cream/85 backdrop-blur-sm">
              <CategoryIcon
                icon={categoryDetail.icon}
                className="size-3.5 text-brand"
              />
              {t("eyebrow")}
            </span>
            <h1 className="mt-4 max-w-3xl font-display text-[36px] font-semibold leading-[1.02] tracking-tight sm:text-5xl lg:text-6xl">
              {categoryDetail.name[locale]}
            </h1>
            <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-cream/80 sm:text-[15px]">
              {categoryDescription}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-[12px] text-cream/75">
              <span className="rounded-full bg-cream/10 px-3 py-1.5 font-medium backdrop-blur-sm">
                {t("categoryProducts", { count: categoryDetail.productCount })}
              </span>
              {categoryDetail.reviewCount > 0 ? (
                <span className="rounded-full bg-cream/10 px-3 py-1.5 backdrop-blur-sm [&_*]:text-cream">
                  <RatingStars
                    rating={categoryDetail.ratingAverage}
                    count={categoryDetail.reviewCount}
                  />
                </span>
              ) : (
                <span className="rounded-full bg-cream/10 px-3 py-1.5 font-medium backdrop-blur-sm">
                  {t("categoryNew")}
                </span>
              )}
            </div>
          </div>
        </section>
      ) : (
        <>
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
        </>
      )}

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
        {t("results", { count: total })}
      </p>

      {items.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              locale={locale}
              href={`/catalogo/${item.slug}`}
              compact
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

      {totalPages > 1 ? (
        <nav
          aria-label={`${t("pagination")} · ${t("pageOf", {
            page: currentPage,
            total: totalPages,
          })}`}
          className="mt-8 flex flex-wrap items-center justify-center gap-2"
        >
          {currentPage > 1 ? (
            <Link
              href={catalogHref({
                category,
                query,
                page: currentPage - 1,
              })}
              className={cn(chipStyles, chipIdle, "gap-1.5")}
            >
              <ChevronLeft className="size-4" />
              {t("previous")}
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={cn(
                chipStyles,
                "cursor-not-allowed border-line bg-surface/60 text-muted/50",
              )}
            >
              <ChevronLeft className="size-4" />
              {t("previous")}
            </span>
          )}

          {pageNumbers.map((item, index) =>
            item === "ellipsis" ? (
              <span
                key={`ellipsis-${index}`}
                aria-hidden="true"
                className="px-1 text-sm text-muted"
              >
                …
              </span>
            ) : (
              <Link
                key={item}
                href={catalogHref({ category, query, page: item })}
                aria-current={item === currentPage ? "page" : undefined}
                className={cn(
                  chipStyles,
                  "min-w-9 justify-center px-3",
                  item === currentPage ? chipActive : chipIdle,
                )}
              >
                {item}
              </Link>
            ),
          )}

          {currentPage < totalPages ? (
            <Link
              href={catalogHref({
                category,
                query,
                page: currentPage + 1,
              })}
              className={cn(chipStyles, chipIdle, "gap-1.5")}
            >
              {t("next")}
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={cn(
                chipStyles,
                "cursor-not-allowed border-line bg-surface/60 text-muted/50",
              )}
            >
              {t("next")}
              <ChevronRight className="size-4" />
            </span>
          )}
        </nav>
      ) : null}
    </main>
  );
}
