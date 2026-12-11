import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { couponRedemptions, coupons } from "@/db/schema";

export type AdminCouponRow = {
  id: string;
  code: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  kind: "percent" | "fixed";
  value: number;
  bonusPoints: number;
  minSubtotalUsdCents: number;
  maxDiscountUsdCents: number | null;
  maxUses: number | null;
  maxUsesPerProfile: number;
  usedCount: number;
  startsOn: string;
  endsOn: string;
  isActive: boolean;
  redemptionCount: number;
};

const couponSelection = {
  id: coupons.id,
  code: coupons.code,
  descriptionEs: coupons.descriptionEs,
  descriptionEn: coupons.descriptionEn,
  kind: coupons.kind,
  value: coupons.value,
  bonusPoints: coupons.bonusPoints,
  minSubtotalUsdCents: coupons.minSubtotalUsdCents,
  maxDiscountUsdCents: coupons.maxDiscountUsdCents,
  maxUses: coupons.maxUses,
  maxUsesPerProfile: coupons.maxUsesPerProfile,
  usedCount: coupons.usedCount,
  startsOn: coupons.startsOn,
  endsOn: coupons.endsOn,
  isActive: coupons.isActive,
  redemptionCount: sql<number>`(
    select count(*)::int from ${couponRedemptions}
    where ${couponRedemptions.couponId} = ${coupons.id}
  )`,
};

export async function getAdminCoupons(): Promise<AdminCouponRow[]> {
  return db
    .select(couponSelection)
    .from(coupons)
    .orderBy(asc(coupons.isActive), asc(coupons.endsOn), asc(coupons.code));
}

export async function getAdminCoupon(
  id: string,
): Promise<AdminCouponRow | null> {
  const [row] = await db
    .select(couponSelection)
    .from(coupons)
    .where(eq(coupons.id, id))
    .limit(1);

  return row ?? null;
}
