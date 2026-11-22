"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type Localized = { es: string; en: string };

export type CartLine = {
  /** Identidad de la línea: producto + variante + modificadores, o combo + selección. */
  key: string;
  kind: "product" | "combo";
  /** `products.id` o `combos.id`, listo para el pedido. */
  refId: string;
  slug: string;
  variantId?: string | null;
  variantName?: Localized;
  name: Localized;
  /** Nombre en español tal como se congela en `order_items.name_snapshot`. */
  nameSnapshot: string;
  modifiers?: { id: string; name: Localized }[];
  comboSelection?: {
    slotId: string;
    slot: Localized;
    options: { id: string; name: Localized }[];
  }[];
  unitCents: number;
  qty: number;
  tint: string;
  monogram: string;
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
      (line.kind !== "product" && line.kind !== "combo")
    ) {
      return [];
    }

    return [
      {
        key: line.key,
        kind: line.kind,
        refId: String(line.refId ?? ""),
        slug: String(line.slug ?? ""),
        variantId: line.variantId ?? null,
        variantName: line.variantName,
        name: line.name,
        nameSnapshot: String(line.nameSnapshot ?? line.name.es),
        modifiers: line.modifiers,
        comboSelection: Array.isArray(line.comboSelection)
          ? line.comboSelection
          : undefined,
        unitCents: Math.max(0, Math.round(line.unitCents)),
        qty: clampQty(Number(line.qty) || 1),
        tint: String(line.tint ?? "from-[#F3E3D3] to-[#E8CFB4]"),
        monogram: String(line.monogram ?? "M"),
      },
    ];
  });
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setLines(sanitize(JSON.parse(raw)));
    } catch {
      // Carrito corrupto o almacenamiento bloqueado: se empieza vacío.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Modo privado o cuota llena: el carrito sigue vivo en memoria.
    }
  }, [lines, ready]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) return;
      try {
        setLines(event.newValue ? sanitize(JSON.parse(event.newValue)) : []);
      } catch {
        setLines([]);
      }
    }

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((line: Omit<CartLine, "qty">, qty = 1) => {
    setLines((previous) => {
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
    setLines((previous) =>
      previous.map((item) =>
        item.key === key ? { ...item, qty: clampQty(qty) } : item,
      ),
    );
  }, []);

  const remove = useCallback((key: string) => {
    setLines((previous) => previous.filter((item) => item.key !== key));
  }, []);

  const clear = useCallback(() => setLines([]), []);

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
  if (line.kind === "combo") {
    return (line.comboSelection ?? [])
      .map(
        (slot) =>
          `${slot.slot[locale]}: ${slot.options
            .map((option) => option.name[locale])
            .join(", ")}`,
      )
      .join(" · ");
  }

  return [line.variantName?.[locale], line.modifiers?.map((m) => m.name[locale]).join(", ")]
    .filter(Boolean)
    .join(" · ");
}

/** Versión compacta para el carrito: solo lo elegido, sin repetir el nombre del espacio. */
export function cartLineSummary(line: CartLine, locale: keyof Localized) {
  if (line.kind === "combo") {
    return (line.comboSelection ?? [])
      .flatMap((slot) => slot.options.map((option) => option.name[locale]))
      .join(" · ");
  }

  return cartLineDetail(line, locale);
}

export { MAX_QTY };
