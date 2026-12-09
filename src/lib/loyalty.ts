/**
 * Reglas de fidelidad de MESIRVE.
 *
 * 1 punto = 1 centavo de descuento (100 puntos = 1 USD).
 * Se acredita 1 punto por USD de producto pagado, multiplicado por la oferta
 * vigente en cada línea. El envío y los puntos canjeados no generan puntos.
 */
export const POINTS_PER_USD = 1;
export const POINTS_PER_USD_REDEEM = 100;
export const MIN_REDEEM_POINTS = 100;
/** 10 % de los puntos que gana cada referido, de forma recurrente. */
export const REFERRAL_REWARD_BPS = 1000;

export type PointsLine = {
  lineTotalUsdCents: number;
  pointsMultiplier: number;
};

/**
 * Puntos que gana un pedido al entregarse. Reparte el descuento y los puntos
 * canjeados de forma proporcional entre las líneas para no premiar dinero que
 * el cliente no pagó.
 */
export function pointsForOrder(input: {
  lines: PointsLine[];
  subtotalUsdCents: number;
  discountUsdCents: number;
  pointsRedeemed: number;
}): number {
  const { lines, subtotalUsdCents, discountUsdCents, pointsRedeemed } = input;

  if (subtotalUsdCents <= 0 || lines.length === 0) return 0;

  const paidProductCents = Math.max(
    0,
    subtotalUsdCents - discountUsdCents - pointsRedeemed,
  );
  if (paidProductCents <= 0) return 0;

  const weightedCents = lines.reduce(
    (sum, line) =>
      sum +
      Math.max(0, line.lineTotalUsdCents) *
        Math.max(1, line.pointsMultiplier),
    0,
  );

  const points = Math.floor(
    (weightedCents * paidProductCents) / (subtotalUsdCents * 100),
  );

  return Math.max(0, points * POINTS_PER_USD);
}

/** Puntos recurrentes que recibe quien recomendó al comprador. */
export function referralPointsFor(orderPoints: number): number {
  if (orderPoints <= 0) return 0;
  const bonus = Math.floor((orderPoints * REFERRAL_REWARD_BPS) / 10_000);
  return Math.max(1, bonus);
}

/** Los puntos se canjean a 1 centavo cada uno. */
export function pointsToCents(points: number): number {
  return Math.max(0, Math.floor(points));
}

/** Puntos que se pueden usar en un pedido sin superar el saldo ni el subtotal. */
export function maxRedeemablePoints(input: {
  balance: number;
  subtotalUsdCents: number;
  discountUsdCents: number;
}): number {
  const availableCents = Math.max(
    0,
    input.subtotalUsdCents - input.discountUsdCents,
  );
  return Math.max(0, Math.min(Math.floor(input.balance), availableCents));
}

/** Normaliza el código de referido que llega por URL o formulario. */
export function normalizeReferralCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!code || code.length > 24) return null;
  return code;
}
