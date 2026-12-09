import { havanaToday } from "./havana";

export type CouponKind = "percent" | "fixed";

export type CouponRule = {
  code: string;
  kind: CouponKind;
  /** Porcentaje en bps (1000 = 10 %) o descuento fijo en centavos. */
  value: number;
  minSubtotalUsdCents: number;
  maxDiscountUsdCents: number | null;
  maxUses: number | null;
  maxUsesPerProfile: number;
  usedCount: number;
  startsOn: string;
  endsOn: string;
  isActive: boolean;
};

export function normalizeCouponCode(value: string) {
  return value.trim().toUpperCase();
}

export function couponWindowActive(
  coupon: Pick<CouponRule, "startsOn" | "endsOn" | "isActive">,
  today = havanaToday(),
) {
  if (!coupon.isActive) return false;
  return coupon.startsOn <= today && today <= coupon.endsOn;
}

export function couponDiscountCents(
  subtotalCents: number,
  kind: CouponKind,
  value: number,
  maxDiscountUsdCents: number | null = null,
) {
  const subtotal = Math.max(0, Math.round(subtotalCents));
  if (subtotal < 1) return 0;

  const raw = Math.max(0, Math.round(value));
  const discount =
    kind === "percent"
      ? Math.round((subtotal * Math.min(9000, raw)) / 10_000)
      : raw;

  const capped =
    maxDiscountUsdCents != null && maxDiscountUsdCents > 0
      ? Math.min(discount, maxDiscountUsdCents)
      : discount;

  return Math.max(0, Math.min(subtotal, capped));
}
