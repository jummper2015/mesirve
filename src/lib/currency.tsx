"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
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

function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCIES.some((currency) => currency.code === value);
}

/**
 * La moneda vive fuera de React (localStorage) y se expone con
 * `useSyncExternalStore`: el servidor pinta USD y el cliente hidrata sin
 * desajustes ni renders en cascada.
 */
const listeners = new Set<() => void>();
let snapshot: CurrencyCode | null = null;

function readStoredCurrency(): CurrencyCode {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && isCurrencyCode(stored)) return stored;
  } catch {
    // Almacenamiento bloqueado: se queda en USD.
  }
  return "USD";
}

function getSnapshot(): CurrencyCode {
  snapshot ??= readStoredCurrency();
  return snapshot;
}

function getServerSnapshot(): CurrencyCode {
  return "USD";
}

function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY) return;
    snapshot = readStoredCurrency();
    listeners.forEach((listener) => listener());
  }

  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function writeCurrency(code: CurrencyCode) {
  snapshot = code;
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Modo privado: la elección se mantiene en memoria.
  }
  listeners.forEach((listener) => listener());
}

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
  const currency = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const setCurrency = useCallback((code: CurrencyCode) => {
    writeCurrency(code);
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
