import type { Metadata } from "next";
import {
  ArrowRight,
  MapPin,
  MessageCircle,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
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
    namespace: "contactPage",
  });

  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    alternates: localeAlternates(locale, "/contacto"),
    openGraph: {
      title: `${t("title")} · MESIRVE`,
      description: t("subtitle"),
      url: localeAlternates(locale, "/contacto").canonical,
    },
  };
}

export default async function ContactPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("contactPage");
  const whatsapp = whatsappUrl(storeWhatsAppNumber(), [
    locale === "en"
      ? "Hi, I'd like help with an order to Granma."
      : "Hola, necesito ayuda con un pedido a Granma.",
  ]);

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="size-1.5 rounded-full bg-brand" />
        {t("eyebrow")}
      </span>

      <h1 className="mt-4 max-w-[14ch] font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
        {t("title")}
      </h1>

      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
        {t("subtitle")}
      </p>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-card bg-ink p-6 text-cream sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-full bg-cream/10 text-cream">
            <MessageCircle className="size-5" strokeWidth={1.9} />
          </span>

          <h2 className="mt-5 font-display text-3xl font-semibold tracking-tight">
            {t("whatsappTitle")}
          </h2>
          <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-cream/70">
            {t("whatsappBody")}
          </p>

          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            className={`${buttonStyles({ variant: "primary", size: "lg" })} mt-6`}
          >
            <MessageCircle className="size-4" strokeWidth={2} />
            {t("whatsappCta")}
            <ArrowRight className="size-4" />
          </a>

          <p className="mt-5 flex items-start gap-2 text-[11.5px] leading-relaxed text-cream/55">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" strokeWidth={2} />
            {t("note")}
          </p>
        </section>

        <div className="grid gap-4">
          <section className="rounded-card border border-line bg-surface p-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
              <ReceiptText className="size-5" strokeWidth={1.9} />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink">
              {t("ordersTitle")}
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              {t("ordersBody")}
            </p>
          </section>

          <section className="rounded-card border border-line bg-surface p-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-leaf-soft text-leaf">
              <MapPin className="size-5" strokeWidth={1.9} />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink">
              {t("zonesTitle")}
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              {t("zonesBody")}
            </p>
            <Link
              href="/zonas"
              className={`${buttonStyles({ variant: "outline", size: "sm" })} mt-4`}
            >
              {t("zonesCta")}
              <ArrowRight className="size-3.5" />
            </Link>
          </section>

          <section className="rounded-card border border-line bg-surface p-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
              <ArrowRight className="size-5" strokeWidth={1.9} />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink">
              {t("howTitle")}
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              {t("howBody")}
            </p>
            <Link
              href="/como-funciona"
              className={`${buttonStyles({ variant: "outline", size: "sm" })} mt-4`}
            >
              {t("howCta")}
              <ArrowRight className="size-3.5" />
            </Link>
          </section>
        </div>
      </div>
    </main>
  );
}
