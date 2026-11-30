import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { LegalPage } from "@/components/legal/legal-page";
import type { Locale } from "@/i18n/routing";
import { getPrivacy } from "@/lib/legal-content";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const doc = getPrivacy(locale);

  return {
    title: `${doc.title} · MESIRVE`,
    description: doc.intro,
    alternates: {
      canonical: locale === "es" ? "/privacidad" : "/en/privacidad",
    },
  };
}

export default async function PrivacyPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("footer");

  return (
    <LegalPage
      doc={getPrivacy(locale)}
      eyebrow={t("legal")}
      contactLabel={t("contact")}
    />
  );
}
