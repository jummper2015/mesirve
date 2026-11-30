import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import type { Locale } from "@/i18n/routing";
import { requireCustomer } from "@/lib/auth";
import { getCheckoutOptions } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: (locale === "en" ? "en" : "es") as Locale,
    namespace: "checkout",
  });

  return {
    title: `${t("title")} · MESIRVE`,
    description: t("subtitle"),
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage() {
  const customer = await requireCustomer("/finalizar");
  const options = await getCheckoutOptions();

  return (
    <CheckoutForm
      options={options}
      customer={{
        fullName: customer.profile.fullName,
        email: customer.profile.email,
        phone: customer.profile.phone,
        countryCode: customer.profile.countryCode,
      }}
    />
  );
}
