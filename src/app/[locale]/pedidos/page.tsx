import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export default async function OrdersPage() {
  const t = await getTranslations("nav");
  return <PlaceholderPage title={t("orders")} />;
}
