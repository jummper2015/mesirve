import { DishArt } from "@/components/ui/dish-art";
import { Price } from "@/components/ui/price";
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
  const card = (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-soft",
        className,
      )}
    >
      <DishArt
        tint={item.tint}
        monogram={item.monogram}
        className="aspect-[4/3] w-full rounded-none"
      />
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-semibold leading-snug text-ink">
            {item.name[locale]}
          </h3>
          <Price
            usdCents={item.priceUsdCents}
            className="shrink-0 text-[15px] font-semibold text-ink"
          />
        </div>
        <p className="line-clamp-2 text-[13px] leading-relaxed text-muted">
          {item.description[locale]}
        </p>
      </div>
    </article>
  );

  if (!href) return card;

  return (
    <Link
      href={href}
      className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
    >
      {card}
    </Link>
  );
}
