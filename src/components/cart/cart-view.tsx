"use client";

import { ArrowRight, MessageCircle, Minus, Plus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui/button";
import { DishArt } from "@/components/ui/dish-art";
import { DishImage } from "@/components/ui/dish-image";
import { Price } from "@/components/ui/price";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cartLineDetail, cartLineSummary, useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { storeWhatsAppNumber, whatsappUrl } from "@/lib/whatsapp";

export function CartView() {
  const t = useTranslations("cart");
  const locale = useLocale() as Locale;
  const { lines, ready, count, subtotalCents, setQty, remove, clear } =
    useCart();

  if (!ready) {
    return (
      <div
        className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14"
        aria-busy
      >
        <div className="h-9 w-52 animate-pulse rounded-full bg-line/60" />
        <div className="mt-8 h-64 animate-pulse rounded-card bg-line/40" />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-[640px] flex-col items-center px-4 pb-24 pt-16 text-center sm:px-6 sm:pt-24">
        <DishArt
          tint="from-[#F6E7D8] to-[#EBD2B8]"
          monogram="M"
          className="size-36 rounded-full"
        />
        <h1 className="mt-8 font-display text-[32px] font-semibold leading-tight tracking-tight text-ink sm:text-[38px]">
          {t("empty")}
        </h1>
        <p className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-muted">
          {t("emptyBody")}
        </p>
        <Link href="/catalogo" className={cn(buttonStyles({ size: "lg" }), "mt-7")}>
          {t("emptyCta")}
          <ArrowRight className="size-4" />
        </Link>
      </main>
    );
  }

  const messageLines = [
    locale === "es"
      ? "Hola MESIRVE, quiero pedir:"
      : "Hi MESIRVE, I would like to order:",
    ...lines.map((line) => {
      const detail = cartLineDetail(line, locale);
      return `${line.qty} × ${line.name[locale]}${
        detail ? ` — ${detail}` : ""
      } — $${(line.unitCents / 100).toFixed(2)} ${t("each")}`;
    }),
    `${t("subtotal")}: $${(subtotalCents / 100).toFixed(2)} USD`,
    `${t("shipping")}: ${t("shippingValue")}`,
  ];

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-36 pt-10 sm:px-6 md:pb-20 lg:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
            <span className="size-1.5 rounded-full bg-brand" />
            {t("items", { count })}
          </span>
          <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">
            {t("subtitle")}
          </p>
        </div>

        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
        >
          <X className="size-3.5" strokeWidth={2} />
          {t("clear")}
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_0.85fr] lg:gap-10">
        <section aria-label={t("title")}>
          <ul className="divide-y divide-line border-y border-line">
            {lines.map((line) => {
              const detail = cartLineSummary(line, locale);

              return (
                <li key={line.key} className="flex gap-3.5 py-4 sm:gap-4">
                  <DishImage
                    imageUrl={line.imageUrl}
                    alt={line.name[locale]}
                    tint={line.tint}
                    monogram={line.monogram}
                    className="size-[72px] shrink-0 rounded-2xl sm:size-20"
                  />

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold leading-snug text-ink">
                          {line.name[locale]}
                        </p>
                        {detail ? (
                          <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted">
                            {detail}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(line.key)}
                        aria-label={`${t("remove")} ${line.name[locale]}`}
                        className="-mr-1 flex size-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-cream hover:text-ink"
                      >
                        <X className="size-4" strokeWidth={2} />
                      </button>
                    </div>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                      <div className="inline-flex items-center rounded-full border border-line bg-surface">
                        <button
                          type="button"
                          onClick={() => setQty(line.key, line.qty - 1)}
                          disabled={line.qty <= 1}
                          aria-label="-"
                          className="flex size-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream disabled:opacity-35"
                        >
                          <Minus className="size-3.5" strokeWidth={2.2} />
                        </button>
                        <span className="min-w-6 text-center text-[13px] font-semibold tabular-nums text-ink">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty(line.key, line.qty + 1)}
                          disabled={line.qty >= 20}
                          aria-label="+"
                          className="flex size-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream disabled:opacity-35"
                        >
                          <Plus className="size-3.5" strokeWidth={2.2} />
                        </button>
                      </div>

                      <div className="text-right">
                        <Price
                          usdCents={line.unitCents * line.qty}
                          className="text-[15px] font-semibold text-ink"
                        />
                        {line.qty > 1 ? (
                          <p className="text-[11px] tabular-nums text-muted">
                            <Price usdCents={line.unitCents} /> {t("each")}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <p className="mt-4 text-[11px] text-muted">{t("note")}</p>
        </section>

        <aside className="h-fit rounded-card border border-line bg-surface p-5 lg:sticky lg:top-24">
          <dl className="space-y-2.5 text-[13px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">{t("subtotal")}</dt>
              <dd className="tabular-nums text-ink">
                <Price usdCents={subtotalCents} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">{t("shipping")}</dt>
              <dd className="text-muted">{t("shippingValue")}</dd>
            </div>
          </dl>

          <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
            {t("shippingNote")}
          </p>

          <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-4">
            <span className="text-[13px] text-muted">{t("total")}</span>
            <Price
              usdCents={subtotalCents}
              className="font-display text-[26px] font-semibold text-ink"
            />
          </div>

          <Link
            href="/finalizar"
            className={cn(buttonStyles({ size: "lg" }), "mt-4 w-full")}
          >
            {t("checkout")}
            <ArrowRight className="size-4" />
          </Link>

          <a
            href={whatsappUrl(storeWhatsAppNumber(), messageLines)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-muted transition-colors hover:text-ink"
          >
            <MessageCircle className="size-3.5" strokeWidth={2} />
            {t("orWhatsapp")}
          </a>

          <Link
            href="/catalogo"
            className={cn(
              buttonStyles({ variant: "ghost", size: "md" }),
              "mt-2 w-full",
            )}
          >
            {t("keepShopping")}
          </Link>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              {t("total")}
            </p>
            <Price
              usdCents={subtotalCents}
              className="text-lg font-semibold text-ink"
            />
          </div>
          <Link
            href="/finalizar"
            className={cn(buttonStyles({ size: "md" }), "ml-auto flex-1")}
          >
            {t("checkout")}
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
