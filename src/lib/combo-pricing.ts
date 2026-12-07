/**
 * Reglas de precio compartidas por el servidor y el cliente. El servidor
 * siempre vuelve a calcular con estas funciones: el navegador solo muestra
 * una vista previa.
 */

export function clampDiscountBps(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(5000, Math.max(0, Math.round(value)));
}

export function discountCents(amountCents: number, bps: number) {
  const safeAmount = Math.max(0, Math.round(amountCents));
  return Math.round((safeAmount * clampDiscountBps(bps)) / 10_000);
}

export type ComboPriceItem = {
  priceUsdCents: number;
  qty: number;
};

export type ComboPricing = {
  regularCents: number;
  discountCents: number;
  totalCents: number;
};

/** Suma los productos y aplica el descuento global de combos personalizados. */
export function customComboPricing(
  items: ComboPriceItem[],
  bps: number,
): ComboPricing {
  const regularCents = items.reduce(
    (sum, item) =>
      sum + Math.max(0, Math.round(item.priceUsdCents)) * Math.max(0, item.qty),
    0,
  );
  const appliedDiscount = discountCents(regularCents, bps);

  return {
    regularCents,
    discountCents: appliedDiscount,
    totalCents: regularCents - appliedDiscount,
  };
}
