"use client";

import { ShoppingBag, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ComboProductPicker,
  type ComboSelection,
} from "@/components/combos/combo-product-picker";
import { buttonStyles } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import type { Locale } from "@/i18n/routing";
import { useCart } from "@/lib/cart";
import { customComboPricing } from "@/lib/combo-pricing";
import type { ComboCatalogProduct } from "@/lib/queries";
import { cn } from "@/lib/utils";

export function CustomComboBuilder({
  catalog,
  rules,
  locale,
}: {
  catalog: ComboCatalogProduct[];
  rules: { discountBps: number; minProducts: number; maxProducts: number };
  locale: Locale;
}) {
  const t = useTranslations("combos");
  const tc = useTranslations("cart");
  const { add, ready } = useCart();
  const [selected, setSelected] = useState<ComboSelection>({});

  const lines = useMemo(
    () =>
      Object.entries(selected)
        .map(([productId, qty]) => {
          const product = catalog.find((item) => item.id === productId);
          return product ? { product, qty } : null;
        })
        .filter(
          (item): item is { product: ComboCatalogProduct; qty: number } =>
            Boolean(item),
        ),
    [catalog, selected],
  );

  const totalUnits = lines.reduce((sum, item) => sum + item.qty, 0);
  const pricing = customComboPricing(
    lines.map((item) => ({
      priceUsdCents: item.product.priceUsdCents,
      qty: item.qty,
    })),
    rules.discountBps,
  );
  const subtotalCents = pricing.regularCents;
  const discountCents = pricing.discountCents;
  const totalCents = pricing.totalCents;
  const readyToAdd =
    lines.length >= rules.minProducts &&
    totalUnits <= rules.maxProducts &&
    totalCents > 0;

  function addToCart() {
    if (!readyToAdd) return;

    const key = `custom:${lines
      .map((item) => `${item.product.id}x${item.qty}`)
      .sort()
      .join("+")}`;

    add({
      key,
      kind: "custom_combo",
      refId: null,
      slug: "combo-personalizado",
      name: {
        es: "Combo personalizado",
        en: "Custom combo",
      },
      nameSnapshot: "Combo personalizado",
      customItems: lines.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        unitCents: item.product.priceUsdCents,
        qty: item.qty,
      })),
      regularCents: subtotalCents,
      savingsCents: discountCents,
      unitCents: totalCents,
      tint: "from-[#F3E3D3] to-[#E8CFB4]",
      monogram: "M",
      imageUrl: null,
    });

    toast.success(tc("added"));
  }

  return (
    <section id="combo-personalizado" className="mt-16 scroll-mt-24">
      <div className="rounded-card border border-line bg-cream/60 p-5 sm:p-7">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
          {t("customKicker")}
        </span>
        <h2 className="mt-2 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[38px]">
          {t("customTitle")}
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
          {t("customSubtitle", {
            discount: (rules.discountBps / 100).toFixed(0),
            min: rules.minProducts,
            max: rules.maxProducts,
          })}
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
        <ComboProductPicker
          products={catalog}
          selected={selected}
          onChange={setSelected}
          locale={locale}
          title={t("customProducts")}
          hint={t("customProductsHint")}
          maxTotal={rules.maxProducts}
        />

        <aside className="h-fit rounded-card border border-line bg-surface p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-brand" strokeWidth={2} />
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
              {t("customSummary")}
            </p>
          </div>

          {lines.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {lines.map((item) => (
                <li
                  key={item.product.id}
                  className="flex items-center justify-between gap-3 text-[13px]"
                >
                  <span className="min-w-0 truncate text-ink">
                    {item.qty} × {item.product.name[locale]}
                  </span>
                  <Price
                    usdCents={item.product.priceUsdCents * item.qty}
                    className="shrink-0 text-muted"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              {t("customEmpty")}
            </p>
          )}

          <div className="mt-5 space-y-2 border-t border-line pt-4 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-muted">{t("customSubtotal")}</span>
              <Price usdCents={subtotalCents} className="text-ink" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">
                {t("customDiscount", {
                  discount: (rules.discountBps / 100).toFixed(0),
                })}
              </span>
              <span className="font-medium text-leaf">
                {discountCents > 0 ? `−${(discountCents / 100).toFixed(2)}` : "—"}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-t border-line pt-2">
              <span className="font-medium text-ink">{t("customTotal")}</span>
              <Price
                usdCents={totalCents}
                className="font-display text-[26px] font-semibold text-ink"
              />
            </div>
          </div>

          {!readyToAdd ? (
            <p className="mt-3 text-[12px] leading-relaxed text-muted">
              {lines.length < rules.minProducts
                ? t("customMin", { min: rules.minProducts })
                : totalUnits > rules.maxProducts
                  ? t("customMax", { max: rules.maxProducts })
                  : t("customEmpty")}
            </p>
          ) : (
            <p className="mt-3 flex items-center gap-1.5 text-[12px] font-medium text-leaf">
              <Sparkles className="size-3.5" strokeWidth={2.2} />
              {t("customSaving", {
                amount: (discountCents / 100).toFixed(2),
              })}
            </p>
          )}

          <button
            type="button"
            onClick={addToCart}
            disabled={!ready || !readyToAdd}
            className={cn(buttonStyles({ size: "lg" }), "mt-4 w-full")}
          >
            <ShoppingBag className="size-4" strokeWidth={2} />
            {tc("add")}
          </button>
        </aside>
      </div>
    </section>
  );
}
