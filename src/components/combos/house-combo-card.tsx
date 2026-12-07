"use client";

import { MessageCircle, Plus, ShoppingBag, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ComboProductPicker,
  type ComboSelection,
} from "@/components/combos/combo-product-picker";
import { buttonStyles } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { Price } from "@/components/ui/price";
import type { Locale } from "@/i18n/routing";
import { useCart } from "@/lib/cart";
import type { ComboCatalogProduct, HouseCombo } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { whatsappUrl } from "@/lib/whatsapp";

export function HouseComboCard({
  combo,
  locale,
  whatsapp,
  orderLabel,
  catalog,
}: {
  combo: HouseCombo;
  locale: Locale;
  whatsapp: string;
  orderLabel: string;
  catalog: ComboCatalogProduct[];
}) {
  const t = useTranslations("cart");
  const tc = useTranslations("combos");
  const { add, ready } = useCart();
  const [showExtras, setShowExtras] = useState(false);
  const [extras, setExtras] = useState<ComboSelection>({});

  const extraLines = useMemo(
    () =>
      Object.entries(extras)
        .map(([productId, qty]) => {
          const product = catalog.find((item) => item.id === productId);
          return product ? { product, qty } : null;
        })
        .filter(
          (item): item is { product: ComboCatalogProduct; qty: number } =>
            Boolean(item),
        ),
    [catalog, extras],
  );

  const extrasCents = extraLines.reduce(
    (sum, item) => sum + item.product.priceUsdCents * item.qty,
    0,
  );
  const totalCents = combo.priceUsdCents + extrasCents;
  const totalSavings = combo.savingsCents;

  const href = whatsappUrl(whatsapp, [
    locale === "es"
      ? "Hola MESIRVE, quiero pedir:"
      : "Hi MESIRVE, I would like to order:",
    `1 × ${combo.name[locale]}`,
    ...extraLines.map(
      (item) => `+ ${item.qty} × ${item.product.name[locale]}`,
    ),
    `Total: $${(totalCents / 100).toFixed(2)} USD`,
  ]);

  function addToCart() {
    const extrasKey = extraLines
      .map((item) => `${item.product.id}x${item.qty}`)
      .sort()
      .join("+");

    add({
      key: `c:${combo.id}${extrasKey ? `:e:${extrasKey}` : ""}`,
      kind: "combo",
      refId: combo.id,
      slug: combo.slug,
      name: combo.name,
      nameSnapshot: combo.name.es,
      comboExtras: extraLines.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        unitCents: item.product.priceUsdCents,
        qty: item.qty,
      })),
      regularCents: totalCents + totalSavings,
      savingsCents: totalSavings,
      unitCents: totalCents,
      tint: combo.tint,
      monogram: combo.monogram,
      imageUrl: combo.imageUrl,
    });

    toast.success(t("added"));
  }

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface">
      <DishImage
        imageUrl={combo.imageUrl}
        alt={combo.name[locale]}
        tint={combo.tint}
        monogram={combo.monogram}
        className="aspect-[16/9] w-full rounded-none"
      />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-[21px] font-semibold leading-tight text-ink">
              {combo.name[locale]}
            </h3>
            {combo.savingsCents > 0 ? (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-leaf/10 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-leaf">
                <Sparkles className="size-3" strokeWidth={2.2} />
                {tc("save", { amount: (combo.savingsCents / 100).toFixed(2) })}
              </span>
            ) : null}
          </div>
          <div className="shrink-0 text-right">
            {combo.regularPriceUsdCents > combo.priceUsdCents ? (
              <p className="text-[12px] text-muted line-through">
                <Price usdCents={combo.regularPriceUsdCents} />
              </p>
            ) : null}
            <Price
              usdCents={combo.priceUsdCents}
              className="font-display text-[21px] font-semibold text-ink"
            />
          </div>
        </div>

        <p className="mt-2 flex-1 text-[13px] leading-relaxed text-muted">
          {combo.description[locale]}
        </p>

        {combo.items.length > 0 ? (
          <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
            {combo.items
              .map(
                (item) =>
                  `${item.quantity} × ${item.name[locale]}`,
              )
              .join(" · ")}
          </p>
        ) : null}

        {combo.allowExtras ? (
          <button
            type="button"
            onClick={() => setShowExtras((value) => !value)}
            className="mt-4 inline-flex items-center gap-1.5 self-start text-[12px] font-semibold text-brand transition-colors hover:text-brand/80"
          >
            <Plus className="size-3.5" strokeWidth={2.4} />
            {showExtras
              ? tc("hideExtras")
              : tc("addExtras", { max: combo.maxExtras })}
          </button>
        ) : null}

        {showExtras ? (
          <div className="mt-3">
            <ComboProductPicker
              products={catalog}
              selected={extras}
              onChange={setExtras}
              locale={locale}
              title={tc("extrasTitle")}
              hint={tc("extrasHint")}
              maxTotal={combo.maxExtras}
            />
          </div>
        ) : null}

        {extrasCents > 0 ? (
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[12.5px]">
            <span className="text-muted">{tc("extrasTotal")}</span>
            <Price usdCents={extrasCents} className="font-semibold text-ink" />
          </div>
        ) : null}

        <button
          type="button"
          onClick={addToCart}
          disabled={!ready}
          className={cn(buttonStyles(), "mt-4 w-full")}
        >
          <ShoppingBag className="size-4" strokeWidth={2} />
          {t("add")} · <Price usdCents={totalCents} />
        </button>

        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
        >
          <MessageCircle className="size-3.5" strokeWidth={2} />
          {orderLabel}
        </a>
      </div>
    </article>
  );
}
