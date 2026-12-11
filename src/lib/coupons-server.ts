import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { couponRedemptions, coupons } from "@/db/schema";
import {
  couponDiscountCents,
  couponWindowActive,
  normalizeCouponCode,
} from "./coupons";
import { havanaToday } from "./havana";

export type CouponCheck =
  | {
      ok: true;
      coupon: {
        id: string;
        code: string;
        kind: "percent" | "fixed";
        value: number;
        minSubtotalUsdCents: number;
        maxDiscountUsdCents: number | null;
        maxUses: number | null;
        maxUsesPerProfile: number;
        usedCount: number;
        bonusPoints: number;
      };
      discountCents: number;
    }
  | { ok: false; error: "coupon" | "coupon_min" };

/** Valida un cupón para un perfil y subtotal, sin consumirlo. */
export async function checkCoupon(
  rawCode: string,
  profileId: string,
  subtotalCents: number,
): Promise<CouponCheck> {
  const code = normalizeCouponCode(rawCode);
  if (!code) return { ok: false, error: "coupon" };

  const [coupon] = await db
    .select({
      id: coupons.id,
      code: coupons.code,
      kind: coupons.kind,
      value: coupons.value,
      minSubtotalUsdCents: coupons.minSubtotalUsdCents,
      maxDiscountUsdCents: coupons.maxDiscountUsdCents,
      maxUses: coupons.maxUses,
      maxUsesPerProfile: coupons.maxUsesPerProfile,
      usedCount: coupons.usedCount,
      bonusPoints: coupons.bonusPoints,
      startsOn: coupons.startsOn,
      endsOn: coupons.endsOn,
      isActive: coupons.isActive,
    })
    .from(coupons)
    .where(eq(coupons.code, code))
    .limit(1);

  if (!coupon || !couponWindowActive(coupon, havanaToday())) {
    return { ok: false, error: "coupon" };
  }

  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
    return { ok: false, error: "coupon" };
  }

  if (subtotalCents < coupon.minSubtotalUsdCents) {
    return { ok: false, error: "coupon_min" };
  }

  const [profileUses] = await db
    .select({ value: count() })
    .from(couponRedemptions)
    .where(
      and(
        eq(couponRedemptions.couponId, coupon.id),
        eq(couponRedemptions.profileId, profileId),
      ),
    );

  if (Number(profileUses?.value ?? 0) >= coupon.maxUsesPerProfile) {
    return { ok: false, error: "coupon" };
  }

  const discountCents = couponDiscountCents(
    subtotalCents,
    coupon.kind,
    coupon.value,
    coupon.maxDiscountUsdCents,
  );

  if (discountCents < 1) return { ok: false, error: "coupon" };

  return {
    ok: true,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      kind: coupon.kind,
      value: coupon.value,
      minSubtotalUsdCents: coupon.minSubtotalUsdCents,
      maxDiscountUsdCents: coupon.maxDiscountUsdCents,
      maxUses: coupon.maxUses,
      maxUsesPerProfile: coupon.maxUsesPerProfile,
      usedCount: coupon.usedCount,
      bonusPoints: coupon.bonusPoints,
    },
    discountCents,
  };
}
