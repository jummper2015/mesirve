"use client";

import { MessageCircle, Minus, Plus, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Price } from "@/components/ui/price";
import { buttonStyles } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { useCart } from "@/lib/cart";
import type { ProductDetail } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { whatsappUrl } from "@/lib/whatsapp";

type Variant = ProductDetail["variants"][number];
type Group = ProductDetail["groups"][number];
type Packaging = ProductDetail["packaging"][number];

const pill =
  "inline-flex items-center justify-center rounded-full border px-4 py-2 text-[13px] font-medium transition-colors";
const pillIdle =
  "border-line bg-surface text-ink hover:border-ink/25 hover:bg-cream";
const pillActive = "border-ink bg-ink text-cream";

export function ProductOrderPanel({
  product,
  variants,
  groups,
  packaging: packagingOptions,
  whatsapp,
  locale,
}: {
  product: {
    id: string;
    slug: string;
    name: { es: string; en: string };
    priceUsdCents: number;
    compareAtPriceUsdCents?: number | null;
    imageUrl?: string | null;
    tint: string;
    monogram: string;
  };
  variants: Variant[];
  groups: Group[];
  packaging: Packaging[];
  whatsapp: string;
  locale: Locale;
}) {
  const t = useTranslations("productPage");
  const tc = useTranslations("cart");
  const { add, ready: cartReady } = useCart();
  const defaultVariant = variants.find((v) => v.isDefault) ?? variants[0] ?? null;

  const [variantId, setVariantId] = useState<string | null>(
    defaultVariant?.id ?? null,
  );
  const [packagingId, setPackagingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);

  const variant = variants.find((v) => v.id === variantId) ?? null;
  const packaging =
    packagingOptions.find((option) => option.id === packagingId) ?? null;

  const chosen = groups.flatMap((group) =>
    (selected[group.id] ?? [])
      .map((id) => group.options.find((option) => option.id === id))
      .filter((option): option is Group["options"][number] => Boolean(option)),
  );

  const baseCents = packaging?.priceUsdCents ?? product.priceUsdCents;
  const unitCents =
    baseCents +
    (variant?.priceDeltaCents ?? 0) +
    chosen.reduce((sum, option) => sum + option.priceDeltaCents, 0);
  const totalCents = unitCents * quantity;
  const compareAtTotalCents =
    !packaging &&
    product.compareAtPriceUsdCents &&
    product.compareAtPriceUsdCents > product.priceUsdCents
      ? (product.compareAtPriceUsdCents +
          (variant?.priceDeltaCents ?? 0) +
          chosen.reduce((sum, option) => sum + option.priceDeltaCents, 0)) *
        quantity
      : null;
  const discountPercent =
    !packaging &&
    product.compareAtPriceUsdCents &&
    product.compareAtPriceUsdCents > product.priceUsdCents
      ? Math.round(
          (1 - product.priceUsdCents / product.compareAtPriceUsdCents) * 100,
        )
      : null;

  const missing = groups.filter((group) => {
    if (!group.isRequired && group.minSelect === 0) return false;
    const count = selected[group.id]?.length ?? 0;
    return count < Math.max(1, group.minSelect);
  });
  const ready = missing.length === 0;

  function addToCart() {
    if (!ready) return;

    add(
      {
        key: `p:${product.id}:${variantId ?? ""}:${packagingId ?? ""}:${chosen
          .map((option) => option.id)
          .sort()
          .join(",")}`,
        kind: "product",
        refId: product.id,
        slug: product.slug,
        variantId: variantId ?? null,
        variantName: variant?.name,
        packagingId: packagingId ?? null,
        packagingName: packaging?.name,
        packagingUnits: packaging?.unitsPerPack ?? null,
        name: product.name,
        nameSnapshot: product.name.es,
        modifiers: chosen.map((option) => ({
          id: option.id,
          name: option.name,
        })),
        unitCents,
        tint: product.tint,
        monogram: product.monogram,
        imageUrl: product.imageUrl ?? null,
      },
      quantity,
    );

    toast.success(tc("added"));
  }

  function toggle(group: Group, optionId: string) {
    setSelected((previous) => {
      const current = previous[group.id] ?? [];

      if (current.includes(optionId)) {
        return {
          ...previous,
          [group.id]: current.filter((id) => id !== optionId),
        };
      }

      if (group.maxSelect <= 1) {
        return { ...previous, [group.id]: [optionId] };
      }

      if (current.length >= group.maxSelect) return previous;

      return { ...previous, [group.id]: [...current, optionId] };
    });
  }

  function buildMessage() {
    const lines = [
      locale === "es"
        ? "Hola MESIRVE, quiero pedir:"
        : "Hi MESIRVE, I would like to order:",
      `${quantity} × ${product.name[locale]}${
        variant ? ` (${variant.name[locale]})` : ""
      }${packaging ? ` · ${packaging.name[locale]}` : ""}`,
    ];

    for (const group of groups) {
      const ids = selected[group.id] ?? [];
      if (ids.length === 0) continue;
      const names = ids
        .map((id) => group.options.find((option) => option.id === id))
        .filter((option): option is Group["options"][number] => Boolean(option))
        .map((option) => option.name[locale]);
      lines.push(`${group.name[locale]}: ${names.join(", ")}`);
    }

    lines.push(`${t("total")}: $${(totalCents / 100).toFixed(2)} USD`);
    return lines.join("\n");
  }

  const waHref = whatsappUrl(whatsapp, buildMessage().split("\n"));

  return (
    <>
      <div className="mt-6">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Price
          usdCents={totalCents}
          className="font-display text-3xl font-semibold tracking-tight text-ink"
        />
        {compareAtTotalCents !== null ? (
          <>
            <Price
              usdCents={compareAtTotalCents}
              className="text-[15px] text-muted line-through"
            />
            {discountPercent !== null ? (
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand">
                −{discountPercent}%
              </span>
            ) : null}
          </>
        ) : null}
        {quantity > 1 ? (
          <span className="text-[13px] text-muted">
            {quantity} × <Price usdCents={unitCents} />
          </span>
        ) : null}
      </div>

      {packagingOptions.length > 0 ? (
        <fieldset className="mt-6">
          <legend className="text-[13px] font-semibold uppercase tracking-wider text-muted">
            {t("packaging")}
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPackagingId(null)}
              aria-pressed={packagingId === null}
              className={cn(
                pill,
                packagingId === null ? pillActive : pillIdle,
              )}
            >
              {t("unit")}
              <span className="ml-2 opacity-70">
                <Price usdCents={product.priceUsdCents} />
              </span>
            </button>
            {packagingOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setPackagingId(option.id)}
                aria-pressed={packagingId === option.id}
                className={cn(
                  pill,
                  packagingId === option.id ? pillActive : pillIdle,
                )}
              >
                {option.name[locale]}
                <span className="ml-2 opacity-70">
                  <Price usdCents={option.priceUsdCents} />
                </span>
              </button>
            ))}
          </div>
          {packaging ? (
            <p className="mt-2 text-[11.5px] text-muted">
              {t("packUnits", { count: packaging.unitsPerPack })}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      {variants.length > 0 ? (
        <fieldset className="mt-6">
          <legend className="text-[13px] font-semibold uppercase tracking-wider text-muted">
            {t("size")}
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {variants.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setVariantId(option.id)}
                aria-pressed={option.id === variantId}
                className={cn(
                  pill,
                  option.id === variantId ? pillActive : pillIdle,
                )}
              >
                {option.name[locale]}
                {option.priceDeltaCents !== 0 ? (
                  <span className="ml-2 opacity-70">
                    {option.priceDeltaCents > 0 ? "+" : null}
                    <Price usdCents={option.priceDeltaCents} />
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {groups.map((group) => {
        const active = selected[group.id] ?? [];
        return (
          <fieldset key={group.id} className="mt-6">
            <legend className="flex w-full items-baseline justify-between gap-3">
              <span className="text-[13px] font-semibold uppercase tracking-wider text-muted">
                {group.name[locale]}
              </span>
              <span className="text-[12px] text-muted">
                {group.maxSelect > 1
                  ? `${group.minSelect}–${group.maxSelect}`
                  : t("required", { count: Math.max(1, group.minSelect) })}
              </span>
            </legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {group.options.map((option) => {
                const isActive = active.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => toggle(group, option.id)}
                    aria-pressed={isActive}
                    className={cn(pill, isActive ? pillActive : pillIdle)}
                  >
                    {option.name[locale]}
                    {option.priceDeltaCents !== 0 ? (
                      <span className="ml-2 opacity-70">
                        {option.priceDeltaCents > 0 ? "+" : null}
                        <Price usdCents={option.priceDeltaCents} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-full border border-line bg-surface">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            className="flex size-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream disabled:opacity-40"
            disabled={quantity <= 1}
            aria-label="-"
          >
            <Minus className="size-4" />
          </button>
          <span className="min-w-8 text-center text-sm font-semibold tabular-nums text-ink">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.min(20, value + 1))}
            className="flex size-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream disabled:opacity-40"
            disabled={quantity >= 20}
            aria-label="+"
          >
            <Plus className="size-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={addToCart}
          disabled={!ready || !cartReady}
          className={cn(buttonStyles({ size: "lg" }), "flex-1")}
        >
          <ShoppingBag className="size-4" strokeWidth={2} />
          {t("add")}
        </button>
      </div>

      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!ready}
        className={cn(
          "mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink",
          !ready && "pointer-events-none opacity-50",
        )}
      >
        <MessageCircle className="size-3.5" strokeWidth={2} />
        {t("order")}
      </a>

      {!ready ? (
        <p className="mt-2 text-[12px] text-muted">
          {t("required", { count: 1 })} · {missing[0]?.name[locale]}
        </p>
      ) : null}
      </div>

      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              {t("total")}
            </p>
            <Price
              usdCents={totalCents}
              className="text-lg font-semibold text-ink"
            />
          </div>
          <button
            type="button"
            onClick={addToCart}
            disabled={!ready || !cartReady}
            className={cn(buttonStyles({ size: "md" }), "ml-auto flex-1")}
          >
            <ShoppingBag className="size-4" strokeWidth={2} />
            {t("add")}
          </button>
        </div>
      </div>
    </>
  );
}
