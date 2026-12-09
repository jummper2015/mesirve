import { MapPin, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ClocheMark } from "@/components/ui/cloche-mark";
import { CartLink } from "@/components/cart/cart-link";
import { CurrencySelect } from "@/components/ui/currency-select";
import { LanguageToggle } from "@/components/ui/language-toggle";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  const h = await getTranslations("header");

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-cream/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-ink">
          <ClocheMark className="size-7 text-brand" />
          <span className="font-display text-[19px] font-semibold tracking-tight">
            MESIRVE
          </span>
        </Link>

        <Link
          href="/zonas"
          className="ml-3 hidden items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-medium text-muted transition-colors hover:text-ink lg:flex"
        >
          <MapPin className="size-3.5 text-brand" strokeWidth={2} />
          {h("deliverTo")}{" "}
          <span className="font-semibold text-ink">{h("deliveryLocation")}</span>
        </Link>

        <nav className="ml-6 hidden items-center gap-7 text-sm font-medium text-muted md:flex">
          <Link href="/catalogo" className="transition-colors hover:text-ink">
            {t("catalog")}
          </Link>
          <Link href="/combos" className="transition-colors hover:text-ink">
            {t("combos")}
          </Link>
          <Link href="/ofertas" className="transition-colors hover:text-ink">
            {t("offers")}
          </Link>
          <Link href="/pedidos" className="transition-colors hover:text-ink">
            {t("orders")}
          </Link>
          <Link href="/favoritos" className="transition-colors hover:text-ink">
            {t("favorites")}
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/cuenta"
            aria-label={t("account")}
            className="hidden size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-ink sm:flex"
          >
            <UserRound className="size-5" strokeWidth={1.8} />
          </Link>
          <CurrencySelect />
          <LanguageToggle />
          <CartLink label={h("cartAria")} />
        </div>
      </div>

      <div className="border-t border-line/60 md:hidden">
        <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-2">
          <Link
            href="/zonas"
            className="flex items-center gap-1.5 text-[11px] font-medium text-muted"
          >
            <MapPin className="size-3.5 text-brand" strokeWidth={2} />
            {h("deliverTo")}{" "}
            <span className="text-ink">{h("deliveryLocation")}</span>
          </Link>
          <Link
            href="/cuenta"
            className="ml-auto flex items-center gap-1.5 text-[11px] font-medium text-muted"
          >
            <UserRound className="size-3.5" strokeWidth={1.9} />
            {t("account")}
          </Link>
        </div>
      </div>
    </header>
  );
}
