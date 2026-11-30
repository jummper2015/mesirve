import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { LegalPage } from "@/components/legal/legal-page";
import type { Locale } from "@/i18n/routing";
import { getTerms } from "@/lib/legal-content";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const doc = getTerms(locale);

  return {
    title: `${doc.title} · MESIRVE`,
    description: doc.intro,
    alternates: {
      canonical: locale === "es" ? "/terminos" : "/en/terminos",
    },
  };
}

export default async function TermsPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("footer");

  return (
    <LegalPage
      doc={getTerms(locale)}
      eyebrow={t("legal")}
      contactLabel={t("contact")}
    />
  );
}
