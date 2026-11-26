import type { Metadata } from "next";
import { ArrowRight, MapPin, MessageCircle, Truck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getZones } from "@/lib/queries";
import { localeAlternates } from "@/lib/site";
import { storeWhatsAppNumber, whatsappUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: (locale === "en" ? "en" : "es") as Locale,
    namespace: "zonesPage",
  });

  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    alternates: localeAlternates(locale, "/zonas"),
    openGraph: {
      title: `${t("title")} · MESIRVE`,
      description: t("subtitle"),
      url: localeAlternates(locale, "/zonas").canonical,
    },
  };
}

export default async function ZonesPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("zonesPage");
  const zones = await getZones();
  const whatsapp = whatsappUrl(storeWhatsAppNumber(), [
    locale === "en"
      ? "Hi, I'd like to check delivery in Granma."
      : "Hola, quiero consultar la entrega en Granma.",
    locale === "en" ? "The municipality is: " : "El municipio es: ",
  ]);

  const steps = [t("howStep1"), t("howStep2"), t("howStep3")];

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

      <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-muted">
        <MapPin className="size-3.5 text-brand" strokeWidth={2} />
        {t("count", { count: zones.length })}
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <section aria-labelledby="zonas-lista">
          <h2 id="zonas-lista" className="sr-only">
            {t("eyebrow")}
          </h2>

          {zones.length > 0 ? (
            <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
              {zones.map((zone) => (
                <li
                  key={zone.id}
                  className="flex items-center gap-4 px-5 py-4"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Truck className="size-4.5" strokeWidth={1.8} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-ink">
                      {zone.name}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      {t("feeNote")}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      {t("feeLabel")}
                    </p>
                    <Price
                      usdCents={zone.feeUsdCents}
                      className="mt-0.5 block text-[15px] font-semibold text-ink"
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center">
              <h2 className="font-display text-2xl font-semibold text-ink">
                {t("empty")}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
                {t("emptyBody")}
              </p>
            </div>
          )}

          <p className="mt-4 text-xs leading-relaxed text-muted">
            {t("priceNote")}
          </p>
        </section>

        <aside className="space-y-4">
          <div className="rounded-card border border-line bg-surface p-6">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              {t("howTitle")}
            </h2>
            <ol className="mt-5 space-y-4">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-cream font-display text-xs font-semibold text-brand">
                    {index + 1}
                  </span>
                  <p className="pt-0.5 text-[13.5px] leading-relaxed text-muted">
                    {step}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-card border border-line bg-brand-soft/40 p-6">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              {t("noteTitle")}
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              {t("noteBody")}
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              <a
                href={whatsapp}
                target="_blank"
                rel="noreferrer"
                className={buttonStyles({ size: "md" })}
              >
                <MessageCircle className="size-4" strokeWidth={2} />
                {t("whatsapp")}
              </a>
              <Link
                href="/catalogo"
                className={buttonStyles({ variant: "outline", size: "md" })}
              >
                {t("catalog")}
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
