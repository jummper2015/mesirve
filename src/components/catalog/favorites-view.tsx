"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { ItemCard } from "@/components/catalog/item-card";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { CatalogItem } from "@/lib/catalog";
import { useFavorites } from "@/lib/favorites";
import { cn } from "@/lib/utils";

export function FavoritesView({
  items,
  locale,
}: {
  items: CatalogItem[];
  locale: Locale;
}) {
  const t = useTranslations("favorites");
  const { ids, ready } = useFavorites();

  const favorites = useMemo(() => {
    if (!ready) return [];
    const byId = new Map(items.map((item) => [item.id, item]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }, [ids, items, ready]);

  if (!ready) {
    return (
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <div
            key={key}
            className="h-[268px] animate-pulse rounded-card border border-line bg-surface/70"
          />
        ))}
      </div>
    );
  }

  if (favorites.length === 0) {
    return (
      <div className="mt-10 flex flex-col items-center rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Heart className="size-5" strokeWidth={1.9} />
        </span>
        <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink">
          {t("empty")}
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
          {t("emptyBody")}
        </p>
        <Link
          href="/catalogo"
          className={cn(buttonStyles({ size: "md" }), "mt-6")}
        >
          {t("browse")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mt-4 text-sm text-muted">
        {t("count", { count: favorites.length })}
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {favorites.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            locale={locale}
            href={`/catalogo/${item.slug}`}
          />
        ))}
      </div>
    </>
  );
}
