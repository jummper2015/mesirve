import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["es", "en"],
  defaultLocale: "es",
  localePrefix: "as-needed",
  // El sitio es español primero: no se cambia solo por el idioma del
  // navegador ni por una cookie. El inglés se elige con el selector EN.
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
