import type { Metadata } from "next";
import {
  ArrowRight,
  Check,
  ChevronDown,
  MapPin,
  MessageCircle,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Upload,
  UserRound,
  Wallet,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCheckoutOptions } from "@/lib/queries";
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
    namespace: "howPage",
  });

  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    alternates: localeAlternates(locale, "/como-funciona"),
    openGraph: {
      title: `${t("title")} · MESIRVE`,
      description: t("subtitle"),
      url: localeAlternates(locale, "/como-funciona").canonical,
    },
  };
}

export default async function HowItWorksPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("howPage");
  const { methods } = await getCheckoutOptions();
  const whatsapp = whatsappUrl(storeWhatsAppNumber(), [
    locale === "en"
      ? "Hi, I have a question about an order to Granma."
      : "Hola, tengo una pregunta sobre un pedido a Granma.",
  ]);

  const steps = [
    { Icon: ShoppingBag, title: t("step1Title"), body: t("step1Body") },
    { Icon: UserRound, title: t("step2Title"), body: t("step2Body") },
    { Icon: Wallet, title: t("step3Title"), body: t("step3Body") },
    { Icon: Upload, title: t("step4Title"), body: t("step4Body") },
  ];

  const faqs = [
    { q: t("faq1Q"), a: t("faq1A") },
    { q: t("faq2Q"), a: t("faq2A") },
    { q: t("faq3Q"), a: t("faq3A") },
    { q: t("faq4Q"), a: t("faq4A") },
  ];

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="size-1.5 rounded-full bg-brand" />
        {t("eyebrow")}
      </span>

      <h1 className="mt-4 max-w-[19ch] font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
        {t("title")}
      </h1>

      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">
        {t("subtitle")}
      </p>

      <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(({ Icon, title, body }, index) => (
          <li
            key={title}
            className="rounded-card border border-line bg-surface p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon className="size-5" strokeWidth={1.8} />
              </span>
              <span className="font-display text-sm font-semibold text-muted">
                0{index + 1}
              </span>
            </div>
            <h2 className="mt-4 text-[15px] font-semibold text-ink">{title}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              {body}
            </p>
          </li>
        ))}
      </ol>

      <section className="mt-14 border-t border-line pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
              {t("methodsTitle")}
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-muted">
              {t("methodsSubtitle")}
            </p>
          </div>
          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            className={buttonStyles({ variant: "outline", size: "md" })}
          >
            <MessageCircle className="size-4" strokeWidth={2} />
            {t("whatsapp")}
          </a>
        </div>

        {methods.length > 0 ? (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {methods.map((method) => (
              <li
                key={method.id}
                className="flex items-start gap-3 rounded-card border border-line bg-surface p-4"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-leaf-soft text-leaf">
                  {method.requiresProof ? (
                    <ReceiptText className="size-4" strokeWidth={1.9} />
                  ) : (
                    <MapPin className="size-4" strokeWidth={1.9} />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {locale === "en" ? method.labelEn : method.labelEs}
                  </p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {method.currency} ·{" "}
                    {method.requiresProof
                      ? t("methodProof")
                      : t("methodLocal")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-card border border-dashed border-line bg-surface px-5 py-8 text-sm text-muted">
            {t("methodsEmpty")}
          </p>
        )}
      </section>

      <section className="mt-14 grid gap-4 lg:grid-cols-2">
        <div className="rounded-card border border-line bg-surface p-6 sm:p-7">
          <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Truck className="size-5" strokeWidth={1.9} />
          </span>
          <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink">
            {t("zonesTitle")}
          </h2>
          <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-muted">
            {t("zonesBody")}
          </p>
          <Link
            href="/zonas"
            className={`${buttonStyles({ variant: "outline", size: "md" })} mt-5`}
          >
            {t("zonesCta")}
            <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="rounded-card border border-line bg-surface p-6 sm:p-7">
          <span className="flex size-10 items-center justify-center rounded-full bg-leaf-soft text-leaf">
            <ShieldCheck className="size-5" strokeWidth={1.9} />
          </span>
          <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink">
            {t("trackTitle")}
          </h2>
          <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-muted">
            {t("trackBody")}
          </p>
          <ul className="mt-4 space-y-2">
            {[t("step2Title"), t("step3Title"), t("step4Title")].map(
              (item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-[12.5px] text-muted"
                >
                  <Check className="size-3.5 text-leaf" strokeWidth={2.5} />
                  {item}
                </li>
              ),
            )}
          </ul>
        </div>
      </section>

      <section className="mt-14 border-t border-line pt-10">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
          {t("faqTitle")}
        </h2>

        <div className="mt-5 max-w-3xl">
          {faqs.map((faq) => (
            <details key={faq.q} className="group border-b border-line py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {faq.q}
                <ChevronDown
                  className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180"
                  strokeWidth={2}
                />
              </summary>
              <p className="mt-3 max-w-2xl text-[13.5px] leading-relaxed text-muted">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-14 rounded-card bg-ink px-6 py-8 text-cream sm:px-8 sm:py-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight">
              {t("ctaTitle")}
            </h2>
            <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-cream/70">
              {t("ctaBody")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/catalogo"
              className={buttonStyles({ variant: "primary", size: "lg" })}
            >
              {t("catalog")}
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/combos"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-cream/25 px-6 text-base font-medium text-cream transition-colors hover:bg-cream/10"
            >
              {t("combos")}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
