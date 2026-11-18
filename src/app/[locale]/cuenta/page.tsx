import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export default async function AccountPage() {
  const t = await getTranslations("nav");
  return <PlaceholderPage title={t("account")} />;
}
