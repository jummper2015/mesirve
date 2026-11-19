"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * Tasas de reserva: la fuente real es la tabla `fx_rates` y el layout las
 * inyecta en el provider. Estas solo cubren el caso de que falte una moneda.
 * Pagos desde Europa se cobran en EUR; no se ofrece GBP.
 */
export const CURRENCIES = [
  { code: "USD", label: "USD · Dólar", rate: 1 },
  { code: "MXN", label: "MXN · Peso mexicano", rate: 18.4 },
  { code: "EUR", label: "EUR · Euro", rate: 0.92 },
  { code: "BRL", label: "BRL · Real", rate: 5.6 },
  { code: "UYU", label: "UYU · Peso uruguayo", rate: 41.2 },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

const STORAGE_KEY = "mesirve:currency";

type CurrencyContextValue = {
  currency: CurrencyCode;
  rate: number;
  setCurrency: (code: CurrencyCode) => void;
  format: (usdCents: number) => string;
  locale: string;
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({
  children,
  locale,
  rates,
}: {
  children: ReactNode;
  locale: string;
  /** Tasas desde `fx_rates`. Si falta una moneda se usa la de referencia. */
  rates?: Record<string, number>;
}) {
  const [currency, setCurrencyState] = useState<CurrencyCode>("USD");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && CURRENCIES.some((c) => c.code === stored)) {
      setCurrencyState(stored as CurrencyCode);
    }
  }, []);

  const setCurrency = useCallback((code: CurrencyCode) => {
    setCurrencyState(code);
    window.localStorage.setItem(STORAGE_KEY, code);
  }, []);

  const value = useMemo<CurrencyContextValue>(() => {
    const entry =
      CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
    const rate = rates?.[entry.code] ?? entry.rate;

    const format = (usdCents: number) => {
      const amount = (usdCents / 100) * rate;
      return new Intl.NumberFormat(locale === "es" ? "es" : "en", {
        style: "currency",
        currency: entry.code,
        maximumFractionDigits: entry.code === "USD" ? 2 : 0,
      }).format(amount);
    };

    return { currency, rate, setCurrency, format, locale };
  }, [currency, setCurrency, locale, rates]);

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error("useCurrency must be used inside CurrencyProvider");
  }
  return ctx;
}
