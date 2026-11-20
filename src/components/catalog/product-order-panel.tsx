"use client";

import { MessageCircle, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Price } from "@/components/ui/price";
import { buttonStyles } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import type { ProductDetail } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Variant = ProductDetail["variants"][number];
type Group = ProductDetail["groups"][number];

const pill =
  "inline-flex items-center justify-center rounded-full border px-4 py-2 text-[13px] font-medium transition-colors";
const pillIdle =
  "border-line bg-surface text-ink hover:border-ink/25 hover:bg-cream";
const pillActive = "border-ink bg-ink text-cream";

export function ProductOrderPanel({
  product,
  variants,
  groups,
  whatsapp,
  locale,
}: {
  product: { name: { es: string; en: string }; priceUsdCents: number };
  variants: Variant[];
  groups: Group[];
  whatsapp: string;
  locale: Locale;
}) {
  const t = useTranslations("productPage");
  const defaultVariant = variants.find((v) => v.isDefault) ?? variants[0] ?? null;

  const [variantId, setVariantId] = useState<string | null>(
    defaultVariant?.id ?? null,
  );
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);

  const variant = variants.find((v) => v.id === variantId) ?? null;

  const chosen = groups.flatMap((group) =>
    (selected[group.id] ?? [])
      .map((id) => group.options.find((option) => option.id === id))
      .filter((option): option is Group["options"][number] => Boolean(option)),
  );

  const unitCents =
    product.priceUsdCents +
    (variant?.priceDeltaCents ?? 0) +
    chosen.reduce((sum, option) => sum + option.priceDeltaCents, 0);
  const totalCents = unitCents * quantity;

  const missing = groups.filter((group) => {
    if (!group.isRequired && group.minSelect === 0) return false;
    const count = selected[group.id]?.length ?? 0;
    return count < Math.max(1, group.minSelect);
  });
  const ready = missing.length === 0;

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
      }`,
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

  const waHref = `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
    buildMessage(),
  )}`;

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Price
          usdCents={totalCents}
          className="font-display text-3xl font-semibold tracking-tight text-ink"
        />
        {quantity > 1 ? (
          <span className="text-[13px] text-muted">
            {quantity} × <Price usdCents={unitCents} />
          </span>
        ) : null}
      </div>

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

        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!ready}
          className={cn(
            buttonStyles({ size: "lg" }),
            "flex-1",
            !ready && "pointer-events-none opacity-50",
          )}
        >
          <MessageCircle className="size-4" strokeWidth={2} />
          {t("order")}
        </a>
      </div>

      {!ready ? (
        <p className="mt-2 text-[12px] text-muted">
          {t("required", { count: 1 })} · {missing[0]?.name[locale]}
        </p>
      ) : null}
    </div>
  );
}
