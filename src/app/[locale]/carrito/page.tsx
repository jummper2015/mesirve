import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CartView } from "@/components/cart/cart-view";
import type { Locale } from "@/i18n/routing";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: (locale === "en" ? "en" : "es") as Locale,
    namespace: "cart",
  });

  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    robots: { index: false, follow: false },
  };
}

export default function CartPage() {
  return <CartView />;
}
