import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ClocheMark } from "@/components/ui/cloche-mark";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");

  return (
    <footer className="mt-20 border-t border-line bg-surface pb-24 md:pb-0">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <div className="flex items-center gap-2 text-ink">
            <ClocheMark className="size-6 text-brand" />
            <span className="font-display text-lg font-semibold tracking-tight">
              MESIRVE
            </span>
          </div>
          <p className="mt-3 max-w-xs text-sm text-muted">{t("tagline")}</p>
        </div>

        <FooterColumn
          title={t("shop")}
          links={[
            { label: nav("catalog"), href: "/catalogo" },
            { label: nav("combos"), href: "/combos" },
            { label: nav("offers"), href: "/ofertas" },
            { label: nav("favorites"), href: "/favoritos" },
          ]}
        />
        <FooterColumn
          title={t("help")}
          links={[
            { label: t("how"), href: "/como-funciona" },
            { label: t("zones"), href: "/zonas" },
            { label: t("contact"), href: "/contacto" },
            { label: nav("account"), href: "/cuenta" },
          ]}
        />
        <FooterColumn
          title={t("legal")}
          links={[
            { label: t("terms"), href: "/terminos" },
            { label: t("privacy"), href: "/privacidad" },
          ]}
        />
      </div>

      <div className="mx-auto max-w-[1200px] border-t border-line px-4 py-5 text-xs text-muted sm:px-6">
        © {new Date().getFullYear()} MESIRVE. {t("rights")}
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
        {title}
      </h2>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="text-sm text-muted transition-colors hover:text-ink"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
