"use server";

import { getCustomerUser } from "@/lib/auth";
import { checkCoupon } from "@/lib/coupons-server";

export type PreviewCouponResult =
  | { ok: true; code: string; discountCents: number }
  | { ok: false; error: "auth" | "coupon" | "coupon_min" };

export async function previewCoupon(
  raw: unknown,
): Promise<PreviewCouponResult> {
  const customer = await getCustomerUser();
  if (!customer) return { ok: false, error: "auth" };

  const input =
    typeof raw === "object" && raw !== null
      ? (raw as { code?: unknown; subtotalCents?: unknown })
      : {};

  const code = String(input.code ?? "").trim().slice(0, 32);
  const subtotalCents = Math.max(
    0,
    Math.min(
      10_000_000,
      Math.round(Number(input.subtotalCents ?? 0) || 0),
    ),
  );

  if (!code || subtotalCents < 1) {
    return { ok: false, error: "coupon" };
  }

  const result = await checkCoupon(code, customer.userId, subtotalCents);
  if (!result.ok) return result;

  return {
    ok: true,
    code: result.coupon.code,
    discountCents: result.discountCents,
  };
}
