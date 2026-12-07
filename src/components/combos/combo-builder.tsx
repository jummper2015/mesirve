"use client";

import { Check, MessageCircle, Plus, ShoppingBag } from "lucide-react";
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
import { discountCents as applyDiscountCents } from "@/lib/combo-pricing";
import type {
  ComboBuilderData,
  ComboBuilderSlot,
  ComboCatalogProduct,
} from "@/lib/queries";
import { cn } from "@/lib/utils";
import { whatsappUrl } from "@/lib/whatsapp";

export function ComboBuilder({
  builder,
  locale,
  whatsapp,
  catalog,
}: {
  builder: ComboBuilderData;
  locale: Locale;
  whatsapp: string;
  catalog: ComboCatalogProduct[];
}) {
  const t = useTranslations("combos");
  const tc = useTranslations("cart");
  const { add } = useCart();
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [showExtras, setShowExtras] = useState(false);
  const [extras, setExtras] = useState<ComboSelection>({});

  const chosen = builder.slots.flatMap((slot) =>
    (selected[slot.id] ?? [])
      .map((id) => slot.options.find((option) => option.id === id))
      .filter(
        (option): option is ComboBuilderSlot["options"][number] =>
          Boolean(option),
      ),
  );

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
  const baseCents =
    builder.priceUsdCents +
    chosen.reduce((sum, option) => sum + option.priceDeltaCents, 0);
  const discountCents = applyDiscountCents(baseCents, builder.discountBps);
  const totalCents = baseCents - discountCents + extrasCents;

  const pending = builder.slots.filter((slot) => {
    if (slot.options.length === 0) return true;
    const count = selected[slot.id]?.length ?? 0;
    return count < Math.max(1, slot.minSelect) && slot.minSelect !== 0;
  });
  const ready = pending.length === 0;

  function addToCart() {
    if (!ready) return;

    const selection = builder.slots.flatMap((slot) => {
      const ids = selected[slot.id] ?? [];
      if (ids.length === 0) return [];

      const options = ids
        .map((id) => slot.options.find((option) => option.id === id))
        .filter(
          (option): option is ComboBuilderSlot["options"][number] =>
            Boolean(option),
        );

      return [{ slotId: slot.id, slot: slot.label, options: options.map((o) => ({ id: o.id, name: o.name })) }];
    });

    const extrasKey = extraLines
      .map((item) => `${item.product.id}x${item.qty}`)
      .sort()
      .join("+");

    add({
      key: `c:${builder.id}:${builder.slots
        .map((slot) => (selected[slot.id] ?? []).slice().sort().join("+"))
        .join("|")}${extrasKey ? `:e:${extrasKey}` : ""}`,
      kind: "combo",
      refId: builder.id,
      slug: builder.slug,
      name: builder.name,
      nameSnapshot: builder.name.es,
      comboSelection: selection,
      comboExtras: extraLines.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        unitCents: item.product.priceUsdCents,
        qty: item.qty,
      })),
      regularCents: totalCents + discountCents,
      savingsCents: discountCents,
      unitCents: totalCents,
      tint: builder.tint,
      monogram: builder.monogram,
      imageUrl: builder.imageUrl,
    });

    toast.success(tc("added"));
  }

  function toggle(slot: ComboBuilderSlot, optionId: string) {
    setSelected((previous) => {
      const current = previous[slot.id] ?? [];

      if (current.includes(optionId)) {
        return {
          ...previous,
          [slot.id]: current.filter((id) => id !== optionId),
        };
      }

      if (slot.maxSelect <= 1) {
        return { ...previous, [slot.id]: [optionId] };
      }

      if (current.length >= slot.maxSelect) return previous;

      return { ...previous, [slot.id]: [...current, optionId] };
    });
  }

  const lines = [
    locale === "es"
      ? "Hola MESIRVE, quiero pedir:"
      : "Hi MESIRVE, I would like to order:",
    `1 × ${builder.name[locale]}`,
    ...builder.slots.flatMap((slot) => {
      const ids = selected[slot.id] ?? [];
      if (ids.length === 0) return [];
      const names = ids
        .map((id) => slot.options.find((option) => option.id === id))
        .filter(
          (option): option is ComboBuilderSlot["options"][number] =>
            Boolean(option),
        )
        .map((option) => option.name[locale]);
      return [`· ${slot.label[locale]}: ${names.join(", ")}`];
    }),
    ...extraLines.map(
      (item) => `· ${locale === "es" ? "Extras" : "Extras"}: ${item.qty} × ${item.product.name[locale]}`,
    ),
    `Total: $${(totalCents / 100).toFixed(2)} USD`,
  ];

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
      <div className="space-y-7">
        {builder.slots.map((slot, index) => {
          const active = selected[slot.id] ?? [];
          const full = slot.options.length === 0;

          return (
            <div
              key={slot.id}
              className={cn(index > 0 && "border-t border-line pt-7")}
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="flex items-baseline gap-2 text-[15px] font-semibold text-ink">
                  <span className="text-[13px] tabular-nums text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {slot.label[locale]}
                </h3>
                {slot.maxSelect > 1 ? (
                  <span className="text-[12px] text-muted">
                    {t("upTo", { count: slot.maxSelect })}
                  </span>
                ) : null}
              </div>

              {full ? (
                <p className="mt-3 text-[13px] text-muted">{t("noOptions")}</p>
              ) : (
                <div
                  className={cn(
                    "mt-3 grid gap-2",
                    slot.options.length > 1 && "sm:grid-cols-2",
                  )}
                >
                  {slot.options.map((option) => {
                    const isActive = active.includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggle(slot, option.id)}
                        aria-pressed={isActive}
                        className={cn(
                          "flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition-colors",
                          isActive
                            ? "border-ink bg-cream"
                            : "border-line bg-surface hover:border-ink/20",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-[18px] shrink-0 items-center justify-center rounded-full border transition-colors",
                            isActive
                              ? "border-ink bg-ink text-cream"
                              : "border-line",
                          )}
                        >
                          {isActive ? (
                            <Check className="size-3" strokeWidth={3} />
                          ) : null}
                        </span>
                        <span className="text-[14px] font-medium leading-snug text-ink">
                          {option.name[locale]}
                        </span>
                        {option.priceDeltaCents !== 0 ? (
                          <span className="ml-auto shrink-0 text-[12px] text-muted">
                            {option.priceDeltaCents > 0 ? "+" : null}
                            <Price usdCents={option.priceDeltaCents} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <aside className="h-fit rounded-card border border-line bg-surface p-5 lg:sticky lg:top-24">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          {t("summary")}
        </p>
        <h3 className="mt-1.5 font-display text-[24px] font-semibold leading-tight text-ink">
          {builder.name[locale]}
        </h3>

        <ul className="mt-4 space-y-2.5">
          {builder.slots.map((slot) => {
            const names = (selected[slot.id] ?? [])
              .map((id) => slot.options.find((option) => option.id === id))
              .filter(Boolean)
              .map((option) => option!.name[locale]);

            return (
              <li key={slot.id} className="text-[13px] leading-snug">
                <span className="block text-[11px] uppercase tracking-wider text-muted">
                  {slot.label[locale]}
                </span>
                <span
                  className={cn(
                    names.length > 0 ? "text-ink" : "italic text-muted/70",
                  )}
                >
                  {names.length > 0 ? names.join(", ") : t("empty")}
                </span>
              </li>
            );
          })}
        </ul>

        {builder.allowExtras ? (
          <div className="mt-4 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setShowExtras((value) => !value)}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand transition-colors hover:text-brand/80"
            >
              <Plus className="size-3.5" strokeWidth={2.4} />
              {showExtras
                ? t("hideExtras")
                : t("addExtras", { max: builder.maxExtras })}
            </button>

            {showExtras ? (
              <div className="mt-3">
                <ComboProductPicker
                  products={catalog}
                  selected={extras}
                  onChange={setExtras}
                  locale={locale}
                  title={t("extrasTitle")}
                  hint={t("extrasHint")}
                  maxTotal={builder.maxExtras}
                />
              </div>
            ) : null}

            {extrasCents > 0 ? (
              <div className="mt-3 flex items-center justify-between text-[12.5px]">
                <span className="text-muted">{t("extrasTotal")}</span>
                <Price usdCents={extrasCents} className="font-semibold text-ink" />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-5 flex items-baseline justify-between gap-3 border-t border-line pt-4">
          <div>
            <span className="block text-[13px] text-muted">{t("fixed")}</span>
            {discountCents > 0 ? (
              <span className="mt-0.5 block text-[11.5px] font-medium text-leaf">
                {t("discountApplied", {
                  amount: (discountCents / 100).toFixed(2),
                })}
              </span>
            ) : null}
          </div>
          <Price
            usdCents={totalCents}
            className="font-display text-[26px] font-semibold text-ink"
          />
        </div>

        <button
          type="button"
          onClick={addToCart}
          disabled={!ready}
          className={cn(buttonStyles({ size: "lg" }), "mt-4 w-full")}
        >
          <ShoppingBag className="size-4" strokeWidth={2} />
          {tc("add")}
        </button>

        <a
          href={whatsappUrl(whatsapp, lines)}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!ready}
          className={cn(
            "mt-2.5 inline-flex w-full items-center justify-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink",
            !ready && "pointer-events-none opacity-50",
          )}
        >
          <MessageCircle className="size-3.5" strokeWidth={2} />
          {t("send")}
        </a>

        {!ready ? (
          <p className="mt-2 text-[12px] text-muted">
            {t("missing", { slot: pending[0]?.label[locale] ?? "" })}
          </p>
        ) : null}
      </aside>
    </div>
  );
}
