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

        <nav className="ml-6 hidden items-center gap-7 text-sm font-medium text-muted md:flex">
          <Link href="/catalogo" className="transition-colors hover:text-ink">
            {t("catalog")}
          </Link>
          <Link href="/combos" className="transition-colors hover:text-ink">
            {t("combos")}
          </Link>
          <Link href="/pedidos" className="transition-colors hover:text-ink">
            {t("orders")}
          </Link>
          <Link href="/favoritos" className="transition-colors hover:text-ink">
            {t("favorites")}
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <CurrencySelect />
          <LanguageToggle />
          <CartLink label={h("cartAria")} />
        </div>
      </div>
    </header>
  );
}
