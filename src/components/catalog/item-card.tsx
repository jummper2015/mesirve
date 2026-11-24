import { DishImage } from "@/components/ui/dish-image";
import { Price } from "@/components/ui/price";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { Link } from "@/i18n/navigation";
import type { CatalogItem } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import type { Locale } from "@/i18n/routing";

export function ItemCard({
  item,
  locale,
  href,
  className,
}: {
  item: CatalogItem;
  locale: Locale;
  href?: string;
  className?: string;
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

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-semibold leading-snug text-ink">
            {item.name[locale]}
          </h3>
          <span className="shrink-0 text-right">
            <Price
              usdCents={item.priceUsdCents}
              className="block text-[15px] font-semibold text-ink"
            />
            {compareAt ? (
              <Price
                usdCents={compareAt}
                className="block text-[11px] text-muted line-through"
              />
            ) : null}
          </span>
        </div>
        <p className="line-clamp-2 text-[13px] leading-relaxed text-muted">
          {item.description[locale]}
        </p>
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
