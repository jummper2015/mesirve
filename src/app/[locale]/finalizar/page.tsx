import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import type { Locale } from "@/i18n/routing";
import { requireCustomer } from "@/lib/auth";
import { getPointsBalance, getWelcomeBonusState } from "@/lib/loyalty-server";
import { getCheckoutOptions } from "@/lib/queries";
import { localePath } from "@/lib/site";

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

  if (customer.profile.isManager) {
    const locale = await getLocale();
    redirect(localePath(locale, "/cuenta/puntos?manager=checkout"));
  }

  const [options, pointsBalance, welcomeState] = await Promise.all([
    getCheckoutOptions(),
    getPointsBalance(customer.userId),
    getWelcomeBonusState(customer.userId),
  ]);

  return (
    <CheckoutForm
      pointsBalance={pointsBalance}
      welcomeBonusAvailable={welcomeState.canUseAtCheckout}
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
