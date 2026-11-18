import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export default async function ZonesPage() {
  const t = await getTranslations("footer");
  return <PlaceholderPage title={t("zones")} />;
}
