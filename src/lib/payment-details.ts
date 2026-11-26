export type PaymentDetails = {
  es: string | null;
  en: string | null;
};

/**
 * Los datos de cobro se guardan como texto libre dentro de `account_data` para
 * que el admin pueda escribir titular, cuenta, alias, etc. sin un formulario
 * rígido. Se mantienen versiones en español e inglés.
 */
export function readPaymentDetails(value: unknown): PaymentDetails {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { es: null, en: null };
  }

  const record = value as Record<string, unknown>;
  const es =
    typeof record.detailsEs === "string" && record.detailsEs.trim()
      ? record.detailsEs.trim()
      : null;
  const en =
    typeof record.detailsEn === "string" && record.detailsEn.trim()
      ? record.detailsEn.trim()
      : null;

  return { es, en: en ?? es };
}

export function paymentDetailsForLocale(
  value: unknown,
  locale: "es" | "en",
): string | null {
  const details = readPaymentDetails(value);
  return locale === "es" ? details.es : details.en;
}
