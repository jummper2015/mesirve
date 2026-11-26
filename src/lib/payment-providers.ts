export const PAYMENT_PROVIDERS = [
  { value: "zelle", label: "Zelle" },
  { value: "spei", label: "SPEI" },
  { value: "pix", label: "Pix" },
  { value: "sepa", label: "SEPA" },
  { value: "crypto", label: "Criptomonedas" },
  { value: "cash_cuba", label: "Efectivo en Cuba" },
  { value: "other", label: "Otro" },
] as const;

export type PaymentProviderValue = (typeof PAYMENT_PROVIDERS)[number]["value"];

export function isPaymentProvider(value: string): value is PaymentProviderValue {
  return PAYMENT_PROVIDERS.some((provider) => provider.value === value);
}

export function paymentProviderLabel(value: string) {
  return (
    PAYMENT_PROVIDERS.find((provider) => provider.value === value)?.label ?? value
  );
}
