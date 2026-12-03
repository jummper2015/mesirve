import { DishImage } from "@/components/ui/dish-image";
import { Price } from "@/components/ui/price";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { RatingStars } from "@/components/catalog/rating-stars";
import { Link } from "@/i18n/navigation";
import type { CatalogItem } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import type { Locale } from "@/i18n/routing";

export function ItemCard({
  item,
  locale,
  href,
  className,
  compact = false,
}: {
  item: CatalogItem;
  locale: Locale;
  href?: string;
  className?: string;
  /** Tarjeta más densa para la rejilla de dos columnas en móvil. */
  compact?: boolean;
}) {
  const compareAt =
    item.compareAtPriceUsdCents &&
    item.compareAtPriceUsdCents > item.priceUsdCents
      ? item.compareAtPriceUsdCents
      : null;
  const discount = compareAt
    ? Math.round((1 - item.priceUsdCents / compareAt) * 100)
    : null;

  const card = (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-soft",
        className,
      )}
    >
      <div className="relative">
        <DishImage
          imageUrl={item.imageUrl}
          alt={item.name[locale]}
          tint={item.tint}
          monogram={item.monogram}
          className="aspect-[4/3] w-full rounded-none"
        />
        {discount !== null ? (
          <span className="absolute left-3 top-3 rounded-full bg-brand px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-cream shadow-sm">
            −{discount}%
          </span>
        ) : null}
      </div>

      <div
        className={cn(
          "flex flex-1 flex-col gap-1.5",
          compact ? "p-3 sm:p-4" : "p-4",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <h3
            className={cn(
              "font-semibold leading-snug text-ink",
              compact ? "text-[13.5px] sm:text-[15px]" : "text-[15px]",
            )}
          >
            {item.name[locale]}
          </h3>
          <span className="shrink-0 text-right">
            <Price
              usdCents={item.priceUsdCents}
              className={cn(
                "block font-semibold text-ink",
                compact ? "text-[13.5px] sm:text-[15px]" : "text-[15px]",
              )}
            />
            {compareAt ? (
              <Price
                usdCents={compareAt}
                className="block text-[10.5px] text-muted line-through sm:text-[11px]"
              />
            ) : null}
          </span>
        </div>
        <p
          className={cn(
            "line-clamp-2 text-[13px] leading-relaxed text-muted",
            compact && "hidden sm:block",
          )}
        >
          {item.description[locale]}
        </p>
        <RatingStars
          rating={item.ratingAverage}
          count={item.reviewCount}
          className={cn("mt-auto pt-1", compact && "text-[10.5px]")}
        />
      </div>
    </article>
  );

  return (
    <div className="relative">
      {href ? (
        <Link
          href={href}
          className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          {card}
        </Link>
      ) : (
        card
      )}

      {item.kind === "product" ? (
        <FavoriteButton
          productId={item.id}
          name={item.name[locale]}
          className="absolute right-3 top-3 z-10"
        />
      ) : null}
    </div>
  );
}
