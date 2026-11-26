import { routing } from "@/i18n/routing";

export const SITE_NAME = "MESIRVE";
export const DEFAULT_SITE_URL = "https://mesirve.com";

/**
 * URL pública del sitio. En producción debe venir de NEXT_PUBLIC_SITE_URL;
 * si falta o es inválida, usamos el dominio previsto para no romper metadata,
 * sitemap ni enlaces absolutos.
 */
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "http:" || url.protocol === "https:") {
        return url.origin;
      }
    } catch {
      // Configuración inválida: seguimos con el dominio por defecto.
    }
  }

  return DEFAULT_SITE_URL;
}

/** Convierte una ruta relativa o una URL absoluta en una URL absoluta. */
export function absoluteUrl(path = "/"): string {
  try {
    return new URL(path, `${getSiteUrl()}/`).toString();
  } catch {
    return path;
  }
}

/** Ruta localizada: el español va sin prefijo y el inglés con /en. */
export function localePath(locale: string, path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;

  if (locale === routing.defaultLocale) {
    return normalized;
  }

  return `/${locale}${normalized === "/" ? "" : normalized}`;
}

/**
 * Alternates para metadata: canonical autorreferente en el idioma actual y
 * hreflang de las dos versiones. Un canonical global a español perjudicaría
 * la indexación de /en.
 */
export function localeAlternates(locale: string, path = "/") {
  return {
    canonical: localePath(locale, path),
    languages: {
      es: localePath("es", path),
      en: localePath("en", path),
      "x-default": localePath(routing.defaultLocale, path),
    },
  };
}
