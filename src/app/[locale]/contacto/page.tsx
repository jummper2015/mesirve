import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export default async function ContactPage() {
  const t = await getTranslations("footer");
  return <PlaceholderPage title={t("contact")} />;
}
