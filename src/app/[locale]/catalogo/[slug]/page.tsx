import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { ItemCard } from "@/components/catalog/item-card";
import { ProductOrderPanel } from "@/components/catalog/product-order-panel";
import { DishImage } from "@/components/ui/dish-image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getProductBySlug, getRelatedProducts } from "@/lib/queries";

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
  return {
    title: `${product.item.name[language]} · MESIRVE`,
    description: product.item.description[language],
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) notFound();

  const related = await getRelatedProducts(
    product.item.id,
    product.categoryId,
  );

  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("productPage");
  const whatsapp =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || "5350000000";

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-6 sm:px-6 lg:pt-10">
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
              alt={product.item.name[locale]}
              tint={product.item.tint}
              monogram={product.item.monogram}
              priority
              className="aspect-[4/3] w-full"
            />
            <FavoriteButton
              productId={product.item.id}
              name={product.item.name[locale]}
              className="absolute right-4 top-4 size-10"
            />
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-muted">
            {t("note")}
          </p>
        </div>

        <div>
          {product.category ? (
            <span className="inline-flex items-center rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              {product.category.name[locale]}
            </span>
          ) : null}

          <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.05] tracking-tight text-ink sm:text-[44px]">
            {product.item.name[locale]}
          </h1>

          <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-muted">
            {product.item.description[locale]}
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
            whatsapp={whatsapp}
            locale={locale}
          />
        </div>
      </div>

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
                locale={locale}
                href={`/catalogo/${item.slug}`}
              />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
