"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";

export type Localized = { es: string; en: string };

export type CartComboItem = {
  productId: string;
  name: Localized;
  unitCents: number;
  qty: number;
};

export type CartLine = {
  /** Identidad de la línea: producto + variante + modificadores, o combo + selección. */
  key: string;
  kind: "product" | "combo" | "custom_combo";
  /** `products.id` o `combos.id`; null en un combo personalizado. */
  refId: string | null;
  slug: string;
  variantId?: string | null;
  variantName?: Localized;
  packagingId?: string | null;
  packagingName?: Localized;
  packagingUnits?: number | null;
  name: Localized;
  /** Nombre en español tal como se congela en `order_items.name_snapshot`. */
  nameSnapshot: string;
  modifiers?: { id: string; name: Localized }[];
  comboSelection?: {
    slotId: string;
    slot: Localized;
    options: { id: string; name: Localized }[];
  }[];
  /** Productos extra añadidos a un combo de la tienda. */
  comboExtras?: CartComboItem[];
  /** Productos que componen un combo personalizado. */
  customItems?: CartComboItem[];
  /** Suma de productos sin descuento (para mostrar el ahorro). */
  regularCents?: number;
  /** Ahorro mostrado en el carrito. */
  savingsCents?: number;
  unitCents: number;
  qty: number;
  tint: string;
  monogram: string;
  imageUrl?: string | null;
};

const STORAGE_KEY = "mesirve.cart.v2";
const MAX_QTY = 20;

type CartValue = {
  lines: CartLine[];
  ready: boolean;
  count: number;
  subtotalCents: number;
  add: (line: Omit<CartLine, "qty">, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartValue | null>(null);

function clampQty(value: number) {
  return Math.max(1, Math.min(MAX_QTY, Math.round(value)));
}

function sanitize(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const line = entry as Partial<CartLine>;
    if (
      typeof line.key !== "string" ||
      typeof line.name?.es !== "string" ||
      typeof line.unitCents !== "number" ||
      (line.kind !== "product" &&
        line.kind !== "combo" &&
        line.kind !== "custom_combo")
    ) {
      return [];
    }

    return [
      {
        key: line.key,
        kind: line.kind,
        refId: line.refId ?? null,
        slug: String(line.slug ?? ""),
        variantId: line.variantId ?? null,
        variantName: line.variantName,
        packagingId: line.packagingId ?? null,
        packagingName: line.packagingName,
        packagingUnits:
          typeof line.packagingUnits === "number" ? line.packagingUnits : null,
        name: line.name,
        nameSnapshot: String(line.nameSnapshot ?? line.name.es),
        modifiers: line.modifiers,
        comboSelection: Array.isArray(line.comboSelection)
          ? line.comboSelection
          : undefined,
        comboExtras: Array.isArray(line.comboExtras)
          ? line.comboExtras
          : undefined,
        customItems: Array.isArray(line.customItems)
          ? line.customItems
          : undefined,
        regularCents:
          typeof line.regularCents === "number"
            ? Math.max(0, Math.round(line.regularCents))
            : undefined,
        savingsCents:
          typeof line.savingsCents === "number"
            ? Math.max(0, Math.round(line.savingsCents))
            : undefined,
        unitCents: Math.max(0, Math.round(line.unitCents)),
        qty: clampQty(Number(line.qty) || 1),
        tint: String(line.tint ?? "from-[#F3E3D3] to-[#E8CFB4]"),
        monogram: String(line.monogram ?? "M"),
        imageUrl:
          typeof line.imageUrl === "string" && line.imageUrl.length > 0
            ? line.imageUrl
            : null,
      },
    ];
  });
}

type CartState = { lines: CartLine[]; ready: boolean };

const SERVER_STATE: CartState = { lines: [], ready: false };

/**
 * El carrito es un store externo (localStorage) consumido con
 * `useSyncExternalStore`: el servidor pinta vacío y el cliente hidrata sin
 * desajustes, sin renders en cascada y sin un efecto que guarde en cada cambio.
 */
const listeners = new Set<() => void>();
let hydrated = false;
let state: CartState = SERVER_STATE;

function loadLines(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : [];
  } catch {
    // Carrito corrupto o almacenamiento bloqueado: se empieza vacío.
    return [];
  }
}

function persist(lines: CartLine[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Modo privado o cuota llena: el carrito sigue vivo en memoria.
  }
}

function getSnapshot(): CartState {
  if (!hydrated) {
    hydrated = true;
    state = { lines: loadLines(), ready: true };
  }
  return state;
}

function getServerSnapshot(): CartState {
  return SERVER_STATE;
}

function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY) return;
    hydrated = true;
    state = { lines: loadLines(), ready: true };
    listeners.forEach((listener) => listener());
  }

  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function update(updater: (lines: CartLine[]) => CartLine[]) {
  const lines = updater(getSnapshot().lines);
  state = { lines, ready: true };
  persist(lines);
  listeners.forEach((listener) => listener());
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { lines, ready } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const add = useCallback((line: Omit<CartLine, "qty">, qty = 1) => {
    update((previous) => {
      const existing = previous.find((item) => item.key === line.key);

      if (existing) {
        return previous.map((item) =>
          item.key === line.key
            ? { ...item, qty: clampQty(item.qty + qty) }
            : item,
        );
      }

      return [...previous, { ...line, qty: clampQty(qty) }];
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    update((previous) =>
      previous.map((item) =>
        item.key === key ? { ...item, qty: clampQty(qty) } : item,
      ),
    );
  }, []);

  const remove = useCallback((key: string) => {
    update((previous) => previous.filter((item) => item.key !== key));
  }, []);

  const clear = useCallback(() => update(() => []), []);

  const value = useMemo<CartValue>(() => {
    const count = lines.reduce((sum, line) => sum + line.qty, 0);
    const subtotalCents = lines.reduce(
      (sum, line) => sum + line.unitCents * line.qty,
      0,
    );

    return {
      lines,
      ready,
      count,
      subtotalCents,
      add,
      setQty,
      remove,
      clear,
    };
  }, [lines, ready, add, setQty, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart debe usarse dentro de CartProvider");
  }
  return context;
}

/** Texto de una línea, resuelto en el idioma activo al pintar (no al añadir). */
export function cartLineDetail(line: CartLine, locale: keyof Localized) {
  if (line.kind === "custom_combo") {
    return (line.customItems ?? [])
      .map((item) => `${item.qty} × ${item.name[locale]}`)
      .join(" · ");
  }

  if (line.kind === "combo") {
    const parts = (line.comboSelection ?? []).map(
      (slot) =>
        `${slot.slot[locale]}: ${slot.options
          .map((option) => option.name[locale])
          .join(", ")}`,
    );

    if (line.comboExtras?.length) {
      parts.push(
        `${locale === "es" ? "Extras" : "Extras"}: ${line.comboExtras
          .map((item) => `${item.qty} × ${item.name[locale]}`)
          .join(", ")}`,
      );
    }

    return parts.join(" · ");
  }

  const packaging = line.packagingName?.[locale];
  const units =
    packaging && line.packagingUnits
      ? line.packagingUnits === 1
        ? locale === "es"
          ? "1 unidad"
          : "1 unit"
        : locale === "es"
          ? `${line.packagingUnits} unidades`
          : `${line.packagingUnits} units`
      : null;

  return [
    line.variantName?.[locale],
    packaging,
    units,
    line.modifiers?.map((m) => m.name[locale]).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Versión compacta para el carrito: solo lo elegido, sin repetir el nombre del espacio. */
export function cartLineSummary(line: CartLine, locale: keyof Localized) {
  if (line.kind === "custom_combo") {
    return (line.customItems ?? [])
      .flatMap((item) => [
        ...Array.from({ length: Math.min(item.qty, 3) }, () => item.name[locale]),
      ])
      .join(" · ");
  }

  if (line.kind === "combo") {
    const base = (line.comboSelection ?? [])
      .flatMap((slot) => slot.options.map((option) => option.name[locale]))
      .join(" · ");
    const extras = (line.comboExtras ?? [])
      .flatMap((item) => [
        ...Array.from({ length: Math.min(item.qty, 3) }, () => item.name[locale]),
      ])
      .join(" · ");

    return [base, extras].filter(Boolean).join(" · ");
  }

  return cartLineDetail(line, locale);
}

export { MAX_QTY };
