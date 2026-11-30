import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { FavoritesSync } from "@/components/catalog/favorites-sync";
import { FavoritesView } from "@/components/catalog/favorites-view";
import type { Locale } from "@/i18n/routing";
import { getCustomerUser } from "@/lib/auth";
import { getCatalog } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("favorites");
  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    robots: { index: false, follow: false },
  };
}

export default async function FavoritesPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("favorites");
  const items = await getCatalog();
  const user = await getCustomerUser();

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      {user ? <FavoritesSync /> : null}
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="size-1.5 rounded-full bg-brand" />
        {t("eyebrow")}
      </span>

      <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
        {t("title")}
      </h1>

      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
        {t("subtitle")}
      </p>

      <FavoritesView items={items} locale={locale} />
    </main>
  );
}
