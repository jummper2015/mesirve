import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { ItemCard } from "@/components/catalog/item-card";
import { ProductOrderPanel } from "@/components/catalog/product-order-panel";
import { RatingStars } from "@/components/catalog/rating-stars";
import { ReviewForm } from "@/components/catalog/review-form";
import { JsonLd } from "@/components/seo/json-ld";
import { DishImage } from "@/components/ui/dish-image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCustomerUser } from "@/lib/auth";
import {
  getProductBySlug,
  getProductReviews,
  getRelatedProducts,
  getReviewEligibility,
} from "@/lib/queries";
import { absoluteUrl, localeAlternates, localePath } from "@/lib/site";
import { storeWhatsAppNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

type PageParams = { locale: string; slug: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) return { title: "MESIRVE" };

  const language = (locale === "en" ? "en" : "es") as Locale;
  const name = product.item.name[language];
  const description = product.item.description[language];
  const path = `/catalogo/${slug}`;
  const image = product.item.imageUrl
    ? absoluteUrl(product.item.imageUrl)
    : null;

  return {
    title: `${name} · MESIRVE`,
    description,
    alternates: localeAlternates(language, path),
    openGraph: {
      title: `${name} · MESIRVE`,
      description,
      type: "website",
      url: localeAlternates(language, path).canonical,
      ...(image ? { images: [{ url: image, alt: name }] } : {}),
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { slug } = await params;
  const [product, locale, customer] = await Promise.all([
    getProductBySlug(slug),
    getLocale(),
    getCustomerUser(),
  ]);

  if (!product) notFound();

  const [related, reviews, eligibility] = await Promise.all([
    getRelatedProducts(product.item.id, product.categoryId),
    getProductReviews(product.item.id),
    customer
      ? getReviewEligibility(product.item.id, customer.userId)
      : Promise.resolve(null),
  ]);

  const t = await getTranslations("productPage");
  const reviewT = await getTranslations("review");
  const nav = await getTranslations("nav");
  const language = locale as Locale;
  const dateFmt = new Intl.DateTimeFormat(
    language === "en" ? "en-US" : "es-CU",
    { day: "numeric", month: "short", year: "numeric" },
  );
  const whatsapp = storeWhatsAppNumber();

  const name = product.item.name[language];
  const description = product.item.description[language];
  const productPath = `/catalogo/${slug}`;
  const productUrl = absoluteUrl(localePath(locale, productPath));
  const image = product.item.imageUrl
    ? absoluteUrl(product.item.imageUrl)
    : null;

  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    sku: product.item.slug,
    brand: { "@type": "Brand", name: "MESIRVE" },
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "USD",
      price: (product.item.priceUsdCents / 100).toFixed(2),
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  if (description) productJsonLd.description = description;
  if (image) productJsonLd.image = [image];
  if (product.category) {
    productJsonLd.category = product.category.name[language];
  }
  if (product.item.ratingAverage && product.item.reviewCount) {
    productJsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: product.item.ratingAverage.toFixed(1),
      reviewCount: product.item.reviewCount,
    };
  }

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: nav("home"),
        item: absoluteUrl(localePath(locale, "/")),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: nav("catalog"),
        item: absoluteUrl(localePath(locale, "/catalogo")),
      },
      {
        "@type": "ListItem",
        position: 3,
        name,
        item: productUrl,
      },
    ],
  };

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-36 pt-6 sm:px-6 md:pb-20 lg:pt-10">
      <JsonLd data={[productJsonLd, breadcrumbJsonLd]} />

      <Link
        href="/catalogo"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" strokeWidth={2} />
        {t("back")}
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div>
          <div className="relative">
            <DishImage
              imageUrl={product.item.imageUrl}
              alt={product.item.name[language]}
              tint={product.item.tint}
              monogram={product.item.monogram}
              priority
              className="aspect-[4/3] w-full"
            />
            <FavoriteButton
              productId={product.item.id}
              name={product.item.name[language]}
              className="absolute right-4 top-4 size-10"
            />
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-muted">
            {t("note")}
          </p>
        </div>

        <div>
          {product.category ? (
            <Link
              href={`/catalogo?categoria=${product.category.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted transition-colors hover:border-brand/40 hover:text-ink"
            >
              <CategoryIcon
                icon={product.category.icon}
                className="size-3.5 text-brand"
              />
              {product.category.name[language]}
            </Link>
          ) : null}

          <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.05] tracking-tight text-ink sm:text-[44px]">
            {product.item.name[language]}
          </h1>

          <RatingStars
            rating={product.item.ratingAverage}
            count={product.item.reviewCount}
            size="md"
            className="mt-3"
          />

          <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-muted">
            {product.item.description[language]}
          </p>

          <ProductOrderPanel
            product={{
              id: product.item.id,
              slug: product.item.slug,
              name: product.item.name,
              priceUsdCents: product.item.priceUsdCents,
              compareAtPriceUsdCents: product.item.compareAtPriceUsdCents,
              imageUrl: product.item.imageUrl,
              tint: product.item.tint,
              monogram: product.item.monogram,
            }}
            variants={product.variants}
            groups={product.groups}
            packaging={product.packaging}
            whatsapp={whatsapp}
            locale={language}
          />
        </div>
      </div>

      <section className="mt-14 border-t border-line pt-10 lg:mt-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-[26px] font-semibold tracking-tight text-ink sm:text-3xl">
              {t("reviews")}
            </h2>
            <p className="mt-1.5 text-sm text-muted">{reviewT("subtitle")}</p>
          </div>
          <RatingStars
            rating={product.item.ratingAverage}
            count={product.item.reviewCount}
            size="md"
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-3">
            {reviews.length > 0 ? (
              reviews.map((review) => (
                <article
                  key={review.id}
                  className="rounded-card border border-line bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[13px] font-semibold text-ink">
                      {review.authorName}
                    </p>
                    <time
                      dateTime={review.createdAt.toISOString()}
                      className="text-[11px] text-muted"
                    >
                      {dateFmt.format(review.createdAt)}
                    </time>
                  </div>
                  <RatingStars rating={review.rating} className="mt-1.5" />
                  {review.comment ? (
                    <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
                      {review.comment}
                    </p>
                  ) : null}
                </article>
              ))
            ) : (
              <div className="rounded-card border border-dashed border-line bg-surface px-5 py-8 text-center">
                <p className="font-display text-[19px] font-semibold text-ink">
                  {reviewT("empty")}
                </p>
                <p className="mt-1 text-[12.5px] text-muted">
                  {reviewT("emptyHint")}
                </p>
              </div>
            )}
          </div>

          <div>
            {customer ? (
              eligibility ? (
                <ReviewForm
                  productId={product.item.id}
                  orderId={eligibility.orderId}
                  initialReview={eligibility.review}
                />
              ) : (
                <div className="rounded-card border border-dashed border-line bg-cream/50 p-5">
                  <p className="text-[13px] font-medium text-ink">
                    {reviewT("onlyDeliveredTitle")}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                    {reviewT("onlyDelivered")}
                  </p>
                </div>
              )
            ) : (
              <div className="rounded-card border border-line bg-surface p-5">
                <p className="text-[13px] font-medium text-ink">
                  {reviewT("loginTitle")}
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                  {reviewT("loginPrompt")}
                </p>
                <Link
                  href={`/cuenta?next=${encodeURIComponent(productPath)}`}
                  className="mt-3 inline-flex text-[12.5px] font-semibold text-brand hover:underline"
                >
                  {reviewT("login")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {related.length > 0 ? (
        <section className="mt-14 border-t border-line pt-10 lg:mt-20">
          <h2 className="font-display text-[26px] font-semibold tracking-tight text-ink sm:text-3xl">
            {t("related")}
          </h2>
          <p className="mt-1.5 text-sm text-muted">{t("relatedSubtitle")}</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                locale={language}
                href={`/catalogo/${item.slug}`}
              />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
