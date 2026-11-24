"use client";

import { MessageCircle, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { buttonStyles } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { Price } from "@/components/ui/price";
import type { Locale } from "@/i18n/routing";
import { useCart } from "@/lib/cart";
import type { HouseCombo } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { whatsappUrl } from "@/lib/whatsapp";

export function HouseComboCard({
  combo,
  locale,
  whatsapp,
  orderLabel,
}: {
  combo: HouseCombo;
  locale: Locale;
  whatsapp: string;
  orderLabel: string;
}) {
  const t = useTranslations("cart");
  const { add, ready } = useCart();

  const href = whatsappUrl(whatsapp, [
    locale === "es"
      ? "Hola MESIRVE, quiero pedir:"
      : "Hi MESIRVE, I would like to order:",
    `1 × ${combo.name[locale]}`,
    `Total: $${(combo.priceUsdCents / 100).toFixed(2)} USD`,
  ]);

  function addToCart() {
    add({
      key: `c:${combo.id}`,
      kind: "combo",
      refId: combo.id,
      slug: combo.slug,
      name: combo.name,
      nameSnapshot: combo.name.es,
      unitCents: combo.priceUsdCents,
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
          <h3 className="font-display text-[21px] font-semibold leading-tight text-ink">
            {combo.name[locale]}
          </h3>
          <Price
            usdCents={combo.priceUsdCents}
            className="shrink-0 font-display text-[21px] font-semibold text-ink"
          />
        </div>

        <p className="mt-2 flex-1 text-[13px] leading-relaxed text-muted">
          {combo.description[locale]}
        </p>

        <button
          type="button"
          onClick={addToCart}
          disabled={!ready}
          className={cn(buttonStyles(), "mt-5 w-full")}
        >
          <ShoppingBag className="size-4" strokeWidth={2} />
          {t("add")}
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
