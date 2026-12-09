import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DishImage } from "@/components/ui/dish-image";
import { Price } from "@/components/ui/price";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getActiveOffers } from "@/lib/queries";
import { localeAlternates } from "@/lib/site";

export const dynamic = "force-dynamic";

type PageParams = { locale: string };

function asLocale(locale: string): Locale {
  return locale === "en" ? "en" : "es";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: asLocale(locale),
    namespace: "offers",
  });

  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    alternates: localeAlternates(locale, "/ofertas"),
    openGraph: {
      title: `${t("title")} · MESIRVE`,
      description: t("subtitle"),
      url: localeAlternates(locale, "/ofertas").canonical,
    },
  };
}

function formatDate(locale: Locale, isoDate: string) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-ES", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T12:00:00Z`));
}

function formatUsd(locale: Locale, cents: number) {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "es-ES", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export default async function OffersPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { locale: rawLocale } = await params;
  const locale = asLocale(rawLocale);
  const [t, offers] = await Promise.all([
    getTranslations({ locale, namespace: "offers" }),
    getActiveOffers(),
  ]);

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
      <header className="max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 font-display text-[36px] font-semibold leading-[1.05] tracking-tight text-ink sm:text-[46px]">
          {t("title")}
        </h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
          {t("subtitle")}
        </p>
      </header>

      {offers.length === 0 ? (
        <div className="mt-10 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <p className="font-display text-[24px] font-semibold text-ink">
            {t("emptyTitle")}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-muted">
            {t("emptyBody")}
          </p>
          <Link
            href="/catalogo"
            className="mt-5 inline-flex h-10 items-center rounded-full bg-brand px-5 text-[13px] font-semibold text-white transition-colors hover:bg-brand/90"
          >
            {t("browse")}
          </Link>
        </div>
      ) : (
        <div className="mt-10 space-y-12">
          {offers.map((offer) => {
            const discountLabel =
              offer.discountKind === "percent"
                ? t("percentOff", {
                    value: new Intl.NumberFormat(
                      locale === "en" ? "en-US" : "es-ES",
                      { maximumFractionDigits: 1 },
                    ).format(offer.discountValue / 100),
                  })
                : t("fixedOff", {
                    amount: formatUsd(locale, offer.discountValue),
                  });

            return (
              <section
                key={offer.id}
                id={offer.slug}
                className="scroll-mt-24"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="max-w-2xl">
                    <h2 className="font-display text-[26px] font-semibold tracking-tight text-ink sm:text-[30px]">
                      {offer.title[locale]}
                    </h2>
                    {offer.description[locale] ? (
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                        {offer.description[locale]}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-brand-soft px-3 py-1.5 text-[11.5px] font-semibold text-brand">
                      {discountLabel}
                    </span>
                    {offer.pointsMultiplier > 1 ? (
                      <span className="rounded-full bg-leaf/10 px-3 py-1.5 text-[11.5px] font-semibold text-leaf">
                        {t("points", { multiplier: offer.pointsMultiplier })}
                      </span>
                    ) : null}
                    <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11.5px] font-medium text-muted">
                      {t("until", { date: formatDate(locale, offer.endsOn) })}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {offer.products.map((product) => {
                    const percent =
                      product.regularPriceUsdCents > 0
                        ? Math.max(
                            1,
                            Math.round(
                              (1 -
                                product.priceUsdCents /
                                  product.regularPriceUsdCents) *
                                100,
                            ),
                          )
                        : 0;

                    return (
                      <Link
                        key={product.id}
                        href={`/catalogo/${product.slug}`}
                        className="group overflow-hidden rounded-card border border-line bg-surface transition-shadow hover:shadow-soft"
                      >
                        <div className="relative">
                          <DishImage
                            imageUrl={product.imageUrl}
                            alt={product.name[locale]}
                            tint={product.tint}
                            monogram={product.monogram}
                            className="aspect-[4/3] w-full"
                          />
                          {percent > 0 ? (
                            <span className="absolute left-2.5 top-2.5 rounded-full bg-brand px-2 py-1 text-[10.5px] font-bold text-white shadow-sm">
                              −{percent}%
                            </span>
                          ) : null}
                        </div>

                        <div className="p-3.5">
                          <p className="line-clamp-2 text-[13px] font-medium leading-snug text-ink group-hover:text-brand">
                            {product.name[locale]}
                          </p>
                          <div className="mt-2 flex items-baseline gap-2">
                            <Price
                              usdCents={product.priceUsdCents}
                              className="text-[15px] font-semibold text-ink"
                            />
                            <span className="text-[12px] text-muted line-through">
                              <Price usdCents={product.regularPriceUsdCents} />
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
