import { MessageCircle } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { DishArt } from "@/components/ui/dish-art";
import { Price } from "@/components/ui/price";
import type { Locale } from "@/i18n/routing";
import type { HouseCombo } from "@/lib/queries";
import { whatsappUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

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
  const href = whatsappUrl(whatsapp, [
    locale === "es"
      ? "Hola MESIRVE, quiero pedir:"
      : "Hi MESIRVE, I would like to order:",
    `1 × ${combo.name[locale]}`,
    `${locale === "es" ? "Total" : "Total"}: $${(
      combo.priceUsdCents / 100
    ).toFixed(2)} USD`,
  ]);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface">
      <DishArt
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

        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonStyles({ variant: "outline" }), "mt-5 w-full")}
        >
          <MessageCircle className="size-4" strokeWidth={2} />
          {orderLabel}
        </a>
      </div>
    </article>
  );
}
