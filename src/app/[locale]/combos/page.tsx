import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ComboBuilder } from "@/components/combos/combo-builder";
import { CustomComboBuilder } from "@/components/combos/custom-combo-builder";
import { HouseComboCard } from "@/components/combos/house-combo-card";
import type { Locale } from "@/i18n/routing";
import { getCombosPage } from "@/lib/queries";
import { localeAlternates } from "@/lib/site";
import { storeWhatsAppNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

type PageParams = { locale: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: (locale === "en" ? "en" : "es") as Locale,
    namespace: "combos",
  });

  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    alternates: localeAlternates(locale, "/combos"),
    openGraph: {
      title: `${t("title")} · MESIRVE`,
      description: t("subtitle"),
      url: localeAlternates(locale, "/combos").canonical,
    },
  };
}

export default async function CombosPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("combos");
  const whatsapp = storeWhatsAppNumber();
  const { house, builders, catalog, customRules } = await getCombosPage();

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="size-1.5 rounded-full bg-brand" />
        {t("eyebrow")}
      </span>

      <h1 className="mt-4 max-w-[18ch] font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
        {t("title")}
      </h1>

      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
        {t("subtitle")}
      </p>

      {house.length > 0 ? (
        <section className="mt-10">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-ink">
              {t("houseTitle")}
            </h2>
            <p className="hidden text-[13px] text-muted sm:block">
              {t("houseSubtitle")}
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {house.map((combo) => (
              <HouseComboCard
                key={combo.id}
                combo={combo}
                locale={locale}
                whatsapp={whatsapp}
                orderLabel={t("order")}
                catalog={catalog}
              />
            ))}
          </div>
        </section>
      ) : null}

      <CustomComboBuilder
        catalog={catalog}
        rules={customRules}
        locale={locale}
      />

      {builders.map((builder) => (
        <section
          key={builder.id}
          id="constructor"
          className="mt-16 scroll-mt-24"
        >
          <div className="rounded-card border border-line bg-cream/60 p-5 sm:p-7">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
              {t("builderKicker")}
            </span>
            <h2 className="mt-2 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[38px]">
              {t("builderTitle")}
            </h2>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted">
              {t("builderSubtitle")}
            </p>
          </div>

          <div className="mt-8">
            <ComboBuilder
              builder={builder}
              locale={locale}
              whatsapp={whatsapp}
              catalog={catalog}
            />
          </div>
        </section>
      ))}
    </main>
  );
}
