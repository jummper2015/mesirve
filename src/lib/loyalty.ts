/**
 * Reglas de fidelidad de MESIRVE (modelo aprobado en diciembre de 2026).
 *
 * - El cliente gana puntos planos por pedido entregado: 1 punto si el producto
 *   pagado es menor de 100 USD y 2 puntos desde 100 USD. Un punto vale 1 USD.
 * - El canje mínimo es de 5 puntos. Los puntos canjeados no bajan el nivel.
 * - Quien recomendó gana 1 punto por cada pedido entregado de su referido.
 * - Las ofertas y el cupón suman puntos extra fijos; se acumulan entre sí y se
 *   topan con un máximo configurable en el admin.
 * - Los gestores no ganan puntos de cliente: ganan CUP por pedido pagado de un
 *   referido, en un libro separado.
 */
export const POINTS_PER_ORDER_SMALL = 1;
export const POINTS_PER_ORDER_LARGE = 2;
export const LARGE_ORDER_THRESHOLD_USD_CENTS = 10_000;
/** 1 punto = 1 USD = 100 centavos. */
export const POINTS_PER_USD_REDEEM = 1;
export const POINTS_TO_USD_CENTS = 100;
export const MIN_REDEEM_POINTS = 5;
/** Puntos que recibe el referidor por cada pedido entregado del referido. */
export const REFERRAL_POINTS_PER_ORDER = 1;
export const DEFAULT_MAX_BONUS_POINTS = 10;

export const WELCOME_BONUS_USD_CENTS = 500;
export const WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS = 5_000;
export const WELCOME_BONUS_VALID_DAYS = 30;

export const MANAGER_COMMISSION_MIN_USD_CENTS = 4_000;
export const MANAGER_COMMISSION_LARGE_THRESHOLD_USD_CENTS = 10_000;
export const MANAGER_COMMISSION_SMALL_CUP = 2_500;
export const MANAGER_COMMISSION_LARGE_CUP = 5_000;

export type OrderLoyaltyInput = {
  /** Subtotal de productos y combos después de ofertas, antes del cupón. */
  productSubtotalUsdCents: number;
  /** Descuento del cupón, ya validado en el servidor. */
  couponDiscountUsdCents?: number;
  /** Puntos extra de ofertas y cupón, ya sumados. */
  bonusPoints?: number;
  /** Tope configurable en el admin. */
  maxBonusPoints?: number;
};

export type OrderLoyaltyBreakdown = {
  /** Base usada para decidir el nivel: productos después de ofertas y cupón. */
  pointsBaseUsdCents: number;
  tierPoints: number;
  bonusPoints: number;
  totalPoints: number;
};

function normalizedBonusPoints(
  bonusPoints: number | undefined,
  maxBonusPoints: number | undefined,
) {
  const raw = Math.max(0, Math.floor(bonusPoints ?? 0));
  const max = Math.max(
    0,
    Math.floor(maxBonusPoints ?? DEFAULT_MAX_BONUS_POINTS),
  );
  return Math.min(raw, max);
}

/** Desglose de puntos de un pedido entregado. */
export function orderLoyaltyBreakdown(
  input: OrderLoyaltyInput,
): OrderLoyaltyBreakdown {
  const pointsBaseUsdCents = Math.max(
    0,
    Math.floor(input.productSubtotalUsdCents) -
      Math.max(0, Math.floor(input.couponDiscountUsdCents ?? 0)),
  );

  if (pointsBaseUsdCents <= 0) {
    return {
      pointsBaseUsdCents: 0,
      tierPoints: 0,
      bonusPoints: 0,
      totalPoints: 0,
    };
  }

  const tierPoints =
    pointsBaseUsdCents >= LARGE_ORDER_THRESHOLD_USD_CENTS
      ? POINTS_PER_ORDER_LARGE
      : POINTS_PER_ORDER_SMALL;
  const bonusPoints = normalizedBonusPoints(
    input.bonusPoints,
    input.maxBonusPoints,
  );

  return {
    pointsBaseUsdCents,
    tierPoints,
    bonusPoints,
    totalPoints: tierPoints + bonusPoints,
  };
}

/** Puntos que gana un pedido al entregarse. */
export function pointsForOrder(input: OrderLoyaltyInput): number {
  return orderLoyaltyBreakdown(input).totalPoints;
}

/** Puntos que recibe quien recomendó al comprador por cada pedido. */
export function referralPointsFor(): number {
  return REFERRAL_POINTS_PER_ORDER;
}

/** Convierte puntos a centavos de descuento. 1 punto = 100 centavos. */
export function pointsToCents(points: number): number {
  return Math.max(0, Math.floor(points)) * POINTS_TO_USD_CENTS;
}

/**
 * Puntos que se pueden usar en un pedido sin superar el saldo ni el producto
 * que el cliente realmente paga. El envío y el bono de bienvenida no se cubren
 * con puntos.
 */
export function maxRedeemablePoints(input: {
  balance: number;
  subtotalUsdCents: number;
  discountUsdCents: number;
  welcomeBonusUsdCents?: number;
}): number {
  const availableCents = Math.max(
    0,
    Math.floor(input.subtotalUsdCents) -
      Math.max(0, Math.floor(input.discountUsdCents)) -
      Math.max(0, Math.floor(input.welcomeBonusUsdCents ?? 0)),
  );
  const balance = Math.max(0, Math.floor(input.balance));
  return Math.min(balance, Math.floor(availableCents / POINTS_TO_USD_CENTS));
}

/** Comisión en CUP de un gestor por un pedido pagado. */
export function managerCommissionCup(input: {
  productSubtotalUsdCents: number;
  couponDiscountUsdCents?: number;
}): number {
  const base = Math.max(
    0,
    Math.floor(input.productSubtotalUsdCents) -
      Math.max(0, Math.floor(input.couponDiscountUsdCents ?? 0)),
  );

  if (base < MANAGER_COMMISSION_MIN_USD_CENTS) return 0;
  if (base >= MANAGER_COMMISSION_LARGE_THRESHOLD_USD_CENTS) {
    return MANAGER_COMMISSION_LARGE_CUP;
  }
  return MANAGER_COMMISSION_SMALL_CUP;
}

/** Normaliza el código de referido que llega por URL o formulario. */
export function normalizeReferralCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!code || code.length > 24) return null;
  return code;
}
