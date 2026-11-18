import { getRequestConfig } from "next-intl/server";
import { routing, type Locale } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = (
    routing.locales.includes(requested as Locale)
      ? requested
      : routing.defaultLocale
  ) as Locale;

  return {
    locale,
    timeZone: "America/Havana",
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
