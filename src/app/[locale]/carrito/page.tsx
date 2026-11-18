import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export default async function CartPage() {
  const t = await getTranslations("header");
  return <PlaceholderPage title={t("cart")} />;
}
