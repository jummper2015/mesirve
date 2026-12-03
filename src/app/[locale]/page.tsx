import type { Metadata } from "next";
import {
  ArrowRight,
  Check,
  Gift,
  MapPin,
  Search,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { ItemCard } from "@/components/catalog/item-card";
import { JsonLd } from "@/components/seo/json-ld";
import { Price } from "@/components/ui/price";
import { getStorefront } from "@/lib/queries";
import { absoluteUrl, localeAlternates, localePath } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { Locale } from "@/i18n/routing";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: (locale === "en" ? "en" : "es") as Locale,
    namespace: "meta",
  });

  return {
    title: t("title"),
    description: t("description"),
    alternates: localeAlternates(locale, "/"),
    openGraph: {
      title: t("title"),
      description: t("description"),
      url: localeAlternates(locale, "/").canonical,
    },
  };
}

export default async function HomePage() {
  const h = await getTranslations("home");
  const locale = (await getLocale()) as Locale;

  const {
    products,
    combos,
    categories: allCategories,
    zones,
    rateCards,
  } = await getStorefront();

  const categories = allCategories.filter((category) =>
    products.some((item) => item.categorySlug === category.slug),
  );
  const offers = products
    .filter(
      (item) =>
        item.compareAtPriceUsdCents !== null &&
        item.compareAtPriceUsdCents !== undefined &&
        item.compareAtPriceUsdCents > item.priceUsdCents,
    )
    .slice(0, 4);
  // La home no lista las 200 filas: muestra una selección curada y deriva
  // el resto al catálogo. Los productos con foto van primero.
  const popular = [...products]
    .sort(
      (a, b) => Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)),
    )
    .slice(0, 8);
  const builderSteps = h.raw("builderSteps") as string[];
  const trust = [h("trustOne"), h("trustTwo"), h("trustThree")];
  const siteUrl = absoluteUrl(localePath(locale, "/"));
  const catalogUrl = absoluteUrl(localePath(locale, "/catalogo"));
  const rateDateFmt = new Intl.DateTimeFormat(
    locale === "en" ? "en-US" : "es-CU",
    { day: "numeric", month: "long", year: "numeric" },
  );
  const latestRateDate = rateCards
    .map((card) => card.effectiveOn)
    .sort()
    .at(-1);
  const numberFmt = (decimals: number) =>
    new Intl.NumberFormat(locale === "en" ? "en-US" : "es", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  const siteJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "MESIRVE",
      url: siteUrl,
      logo: absoluteUrl("/icons/icon-512.png"),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "MESIRVE",
      url: siteUrl,
      inLanguage: locale,
      potentialAction: {
        "@type": "SearchAction",
        target: `${catalogUrl}?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];

  return (
    <>
      <JsonLd data={siteJsonLd} />

      {/* Hero */}
      <section className="relative">
        <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pb-14 pt-8 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:pb-20 lg:pt-14">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <span className="size-1.5 rounded-full bg-brand" />
              {h("eyebrow")}
            </span>

            <h1 className="mt-5 font-display text-[42px] font-semibold leading-[0.98] tracking-tight text-ink sm:text-6xl lg:text-[66px]">
              {h("title")}
            </h1>

            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted sm:text-base">
              {h("subtitle")}
            </p>

            <form
              action={localePath(locale, "/catalogo")}
              method="get"
              role="search"
              className="mt-6 flex w-full max-w-lg items-center gap-2"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
                  strokeWidth={2}
                  aria-hidden
                />
                <input
                  type="search"
                  name="q"
                  placeholder={h("searchPlaceholder")}
                  aria-label={h("searchLabel")}
                  className="h-12 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </div>
              <button type="submit" className={buttonStyles({ size: "lg" })}>
                {h("searchButton")}
              </button>
            </form>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/combos" className={buttonStyles({ size: "lg" })}>
                {h("ctaPrimary")}
                <ArrowRight className="size-4" strokeWidth={2} />
              </Link>
              <Link
                href="/como-funciona"
                className={buttonStyles({ variant: "outline", size: "lg" })}
              >
                {h("ctaSecondary")}
              </Link>
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
              {trust.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-1.5 text-[13px] text-muted"
                >
                  <Check className="size-3.5 text-leaf" strokeWidth={2.5} />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <HeroArt />
        </div>
      </section>

      {/* Tasas del día, justo debajo del hero */}
      {rateCards.length > 0 ? (
        <section className="mx-auto max-w-[1200px] px-4 pb-2 sm:px-6">
          <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
                  {h("fxEyebrow")}
                </p>
                <h2 className="mt-1 font-display text-[23px] font-semibold tracking-tight text-ink sm:text-[27px]">
                  {h("fxTitle")}
                </h2>
              </div>
              {latestRateDate ? (
                <p className="text-[11px] text-muted">
                  {h("fxUpdated", {
                    date: rateDateFmt.format(
                      new Date(`${latestRateDate}T12:00:00`),
                    ),
                  })}
                </p>
              ) : null}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {rateCards.map((card) => (
                <div
                  key={card.code}
                  className="rounded-xl border border-line bg-cream/45 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      {card.code}
                    </span>
                    <span className="text-[10.5px] text-muted">
                      {card.symbol}
                    </span>
                  </div>
                  <p className="mt-1 text-[15px] font-semibold tabular-nums text-ink">
                    {numberFmt(card.decimals).format(card.rate)}
                  </p>
                  <p className="text-[10.5px] leading-tight text-muted">
                    1 USD = {numberFmt(card.decimals).format(card.rate)}{" "}
                    {card.code}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              {h("fxNote")}
            </p>
          </div>
        </section>
      ) : null}

      {/* Combos */}
      <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:py-16">
        <SectionHead
          title={h("combosTitle")}
          subtitle={h("combosSubtitle")}
          action={
            <Link
              href="/combos"
              className="group inline-flex items-center gap-1 text-sm font-medium text-brand"
            >
              {h("seeAll")}
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          }
        />
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {combos.map((item) => (
            <ItemCard key={item.id} item={item} locale={locale} />
          ))}
          <BuilderCard
            kicker={h("builderKicker")}
            title={h("builderTitle")}
            body={h("builderBody")}
            cta={h("builderCta")}
            steps={builderSteps}
          />
        </div>
      </section>

      {/* Populares: selección curada, no el catálogo completo */}
      <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:py-16">
        <SectionHead
          title={h("popularTitle")}
          subtitle={h("popularSubtitle")}
          action={
            <Link
              href="/catalogo"
              className="group inline-flex items-center gap-1 text-sm font-medium text-brand"
            >
              {h("seeAll")}
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          }
        />
        <div className="-mx-4 mt-7 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {popular.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              locale={locale}
              href={`/catalogo/${item.slug}`}
              className="w-[78vw] max-w-[290px] shrink-0 snap-start sm:w-auto sm:max-w-none"
            />
          ))}
        </div>
        <div className="mt-8 flex justify-center sm:hidden">
          <Link
            href="/catalogo"
            className={cn(buttonStyles({ variant: "outline" }), "w-full max-w-xs")}
          >
            {h("seeAll")}
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      {/* Ofertas */}
      {offers.length > 0 ? (
        <section className="border-y border-line bg-brand-soft/30">
          <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:py-16">
            <SectionHead
              title={h("offersTitle")}
              subtitle={h("offersSubtitle")}
              action={
                <Link
                  href="/catalogo"
                  className="group inline-flex items-center gap-1 text-sm font-medium text-brand"
                >
                  {h("seeAll")}
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              }
            />
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {offers.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  locale={locale}
                  href={`/catalogo/${item.slug}`}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Categories */}
      <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:py-16">
        <SectionHead
          title={h("categoriesTitle")}
          subtitle={h("categoriesSubtitle")}
        />
        <div className="mt-7 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(110px,1fr))]">
          {categories.map((category) => {
            const count = products.filter(
              (item) => item.categorySlug === category.slug,
            ).length;
            return (
              <Link
                key={category.slug}
                href={`/catalogo?categoria=${category.slug}`}
                className="group flex flex-col items-center rounded-card border border-line bg-surface px-3 py-4 text-center transition-[border-color,box-shadow] hover:border-ink/15 hover:shadow-soft"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand transition-colors group-hover:bg-brand group-hover:text-cream">
                  <CategoryIcon icon={category.icon} className="size-6" />
                </span>
                <span className="mt-3 text-[13px] font-semibold leading-tight text-ink">
                  {category.name[locale]}
                </span>
                <span className="mt-1 text-[11px] text-muted">
                  {h("categoryCount", { count })}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:py-20">
          <SectionHead title={h("howTitle")} subtitle={h("howSubtitle")} />
          <ol className="mt-9 grid gap-8 md:grid-cols-3 md:gap-6">
            {[
              { title: h("howStep1Title"), body: h("howStep1Body") },
              { title: h("howStep2Title"), body: h("howStep2Body") },
              { title: h("howStep3Title"), body: h("howStep3Body") },
            ].map((step, index) => (
              <li key={step.title} className="relative">
                <span className="flex size-9 items-center justify-center rounded-full border border-line bg-cream font-display text-sm font-semibold text-brand">
                  {index + 1}
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-ink">
                  {step.title}
                </h3>
                <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-muted">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Zones */}
      <section className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
              <MapPin className="size-5" strokeWidth={1.9} />
            </span>
            <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {h("zonesTitle")}
            </h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">
              {h("zonesBody")}
            </p>
            <Link
              href="/zonas"
              className={cn(buttonStyles({ variant: "outline" }), "mt-6")}
            >
              {h("zonesCta")}
              <ArrowRight className="size-4" />
            </Link>
          </div>

          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {zones.map((zone) => (
              <li
                key={zone.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-ink">
                  <Truck className="size-4 text-muted" strokeWidth={1.8} />
                  {zone.name}
                </span>
                <Price
                  usdCents={zone.feeUsdCents}
                  className="text-sm font-semibold text-ink"
                />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Points + referrals */}
      <section className="mx-auto max-w-[1200px] px-4 pb-4 sm:px-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-card border border-line bg-surface p-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-leaf-soft text-leaf">
              <ShieldCheck className="size-5" strokeWidth={1.9} />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-ink">
              {h("pointsTitle")}
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              {h("pointsBody")}
            </p>
          </div>
          <div className="rounded-card border border-line bg-surface p-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Gift className="size-5" strokeWidth={1.9} />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-ink">
              {h("referralTitle")}
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              {h("referralBody")}
            </p>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-muted">{h("footnote")}</p>
      </section>
    </>
  );
}

function SectionHead({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 sm:gap-6">
      <div className="min-w-0">
        <h2 className="font-display text-[26px] font-semibold tracking-tight text-ink sm:text-3xl">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

function BuilderCard({
  kicker,
  title,
  body,
  cta,
  steps,
}: {
  kicker: string;
  title: string;
  body: string;
  cta: string;
  steps: string[];
}) {
  return (
    <article className="relative flex flex-col justify-between overflow-hidden rounded-card bg-ink p-6 text-cream">
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 size-48 text-brand/25"
      >
        <circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="100" cy="100" r="38" fill="currentColor" opacity="0.35" />
      </svg>

      <div className="relative">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-brand">
          {kicker}
        </span>
        <h3 className="mt-2 font-display text-2xl font-semibold leading-tight">
          {title}
        </h3>
        <p className="mt-2 max-w-xs text-[13.5px] leading-relaxed text-cream/70">
          {body}
        </p>
      </div>

      <div className="relative mt-6">
        <ol className="space-y-2">
          {steps.map((step, index) => (
            <li
              key={step}
              className="flex items-center gap-2.5 text-[13px] text-cream/85"
            >
              <span className="flex size-5 items-center justify-center rounded-full border border-cream/25 text-[10px] font-semibold">
                {index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <Link
          href="/combos#constructor"
          className={cn(
            buttonStyles({ variant: "primary" }),
            "mt-5 w-full",
          )}
        >
          {cta}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </article>
  );
}

function HeroArt() {
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] border border-line bg-surface shadow-soft">
      <div className="absolute inset-0 bg-[radial-gradient(120%_110%_at_85%_0%,#FBE9E1_0%,#FBF7F2_58%,#FBF7F2_100%)]" />
      <svg
        viewBox="0 0 400 300"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full text-brand"
      >
        <g fill="none" stroke="currentColor">
          <circle cx="200" cy="172" r="118" strokeWidth="0.9" opacity="0.28" />
          <circle cx="200" cy="172" r="90" strokeWidth="0.9" opacity="0.4" />
          <circle cx="200" cy="172" r="62" strokeWidth="1" opacity="0.55" />
        </g>
        <circle cx="200" cy="172" r="34" fill="currentColor" opacity="0.14" />
        <path
          d="M44 268c34-18 82-27 156-27s122 9 156 27"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
          opacity="0.35"
        />
      </svg>

      <div className="absolute left-5 top-5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted backdrop-blur">
        Cuba
      </div>

      <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-line bg-surface/95 p-4 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-ink">Combo Familiar</p>
            <p className="mt-0.5 text-[11px] text-muted">1 principal · 1 bebida · 1 postre</p>
          </div>
          <Price usdCents={2450} className="text-[15px] font-semibold text-ink" />
        </div>
        <div className="mt-3 flex gap-1.5">
          {[0, 1, 2].map((slot) => (
            <div
              key={slot}
              className="h-1.5 flex-1 rounded-full bg-brand"
              style={{ opacity: 1 - slot * 0.28 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
