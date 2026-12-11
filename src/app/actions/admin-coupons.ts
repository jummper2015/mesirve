"use server";

import { count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { couponRedemptions, coupons } from "@/db/schema";
import type { CatalogFormState } from "@/lib/admin-catalog-form";
import { requireAdmin } from "@/lib/auth";
import { normalizeCouponCode } from "@/lib/coupons";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Result<T> =
  | { ok: true; values: T }
  | { ok: false; error: string };

function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function checked(formData: FormData, name: string) {
  const value = formData.get(name);
  return value === "on" || value === "true" || value === "1";
}

function optionalInt(
  raw: string,
  min: number,
  max: number,
): number | null | undefined {
  if (!raw) return null;
  if (!/^\d{1,6}$/.test(raw)) return undefined;
  const value = Number(raw);
  if (value < min || value > max) return undefined;
  return value;
}

function parseMoneyCents(raw: string, allowEmpty = true): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return allowEmpty ? 0 : null;
  const normalized = trimmed.replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  if (!Number.isFinite(cents) || cents < 0 || cents > 1_000_000) return null;
  return cents;
}

function validIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function errorCode(error: unknown) {
  let current: unknown = error;

  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === "object" && current !== null && "code" in current) {
      const code = (current as { code?: unknown }).code;
      if (typeof code === "string" && /^\d{5}$/.test(code)) return code;
    }
    current = (current as { cause?: unknown }).cause;
  }

  return "";
}

function saveError(error: unknown) {
  const code = errorCode(error);
  if (code === "23505") return "code_taken";
  console.error("[admin-cupones] no se pudo guardar:", error);
  return "unknown";
}

function safeReturn(formData: FormData, fallback: string) {
  const value = String(formData.get("returnTo") ?? "");
  return value.startsWith("/admin/") ? value : fallback;
}

function withParam(path: string, key: string, value: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${key}=${value}`;
}

function revalidateCoupons() {
  revalidatePath("/admin/cupones");
  revalidatePath("/finalizar");
  revalidatePath("/");
}

type CouponValues = {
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
  startsOn: string;
  endsOn: string;
  isActive: boolean;
};

function readCoupon(formData: FormData): Result<CouponValues> {
  const code = normalizeCouponCode(field(formData, "code"));
  if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) {
    return { ok: false, error: "code" };
  }

  const descriptionEs = field(formData, "descriptionEs");
  const descriptionEn = field(formData, "descriptionEn");
  if (descriptionEs.length > 300 || descriptionEn.length > 300) {
    return { ok: false, error: "description" };
  }

  const kind = field(formData, "kind");
  if (kind !== "percent" && kind !== "fixed") {
    return { ok: false, error: "kind" };
  }

  const rawValue = field(formData, "value");
  let value: number | null = null;

  if (kind === "percent") {
    if (!/^\d{1,2}$/.test(rawValue)) return { ok: false, error: "value" };
    const percent = Number(rawValue);
    if (percent < 1 || percent > 90) return { ok: false, error: "value" };
    value = percent * 100;
  } else {
    value = parseMoneyCents(rawValue, false);
    if (value === null || value < 1) return { ok: false, error: "value" };
  }

  const bonusPoints = optionalInt(
    field(formData, "bonusPoints") || "0",
    0,
    100,
  );
  if (bonusPoints === undefined || bonusPoints === null) {
    return { ok: false, error: "limits" };
  }

  const minSubtotalUsdCents = parseMoneyCents(
    field(formData, "minSubtotal"),
    true,
  );
  if (minSubtotalUsdCents === null) {
    return { ok: false, error: "value" };
  }

  const rawMaxDiscount = field(formData, "maxDiscount");
  const maxDiscountUsdCents = rawMaxDiscount
    ? parseMoneyCents(rawMaxDiscount, false)
    : null;
  if (rawMaxDiscount && (maxDiscountUsdCents === null || maxDiscountUsdCents < 1)) {
    return { ok: false, error: "value" };
  }

  const maxUses = optionalInt(field(formData, "maxUses"), 1, 100_000);
  if (maxUses === undefined) return { ok: false, error: "limits" };

  const maxUsesPerProfile = optionalInt(
    field(formData, "maxUsesPerProfile") || "1",
    1,
    100,
  );
  if (maxUsesPerProfile === undefined || maxUsesPerProfile === null) {
    return { ok: false, error: "limits" };
  }

  const startsOn = field(formData, "startsOn");
  const endsOn = field(formData, "endsOn");
  if (!validIsoDate(startsOn) || !validIsoDate(endsOn) || startsOn > endsOn) {
    return { ok: false, error: "dates" };
  }

  return {
    ok: true,
    values: {
      code,
      descriptionEs: descriptionEs || null,
      descriptionEn: descriptionEn || null,
      kind,
      value,
      bonusPoints,
      minSubtotalUsdCents,
      maxDiscountUsdCents,
      maxUses,
      maxUsesPerProfile,
      startsOn,
      endsOn,
      isActive: checked(formData, "isActive"),
    },
  };
}

export async function createCoupon(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const parsed = readCoupon(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  let id: string;
  try {
    const [row] = await db
      .insert(coupons)
      .values(parsed.values)
      .returning({ id: coupons.id });
    id = row.id;
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCoupons();
  redirect(`/admin/cupones/${id}?ok=created`);
}

export async function updateCoupon(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const id = field(formData, "id");
  if (!UUID.test(id)) return { error: "not_found", savedAt: null };

  const parsed = readCoupon(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  try {
    const updated = await db
      .update(coupons)
      .set({ ...parsed.values, updatedAt: new Date() })
      .where(eq(coupons.id, id))
      .returning({ id: coupons.id });

    if (updated.length === 0) return { error: "not_found", savedAt: null };
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCoupons();
  return { error: null, savedAt: Date.now() };
}

export async function toggleCouponActive(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isActive: coupons.isActive })
      .from(coupons)
      .where(eq(coupons.id, id))
      .limit(1);

    if (row) {
      await db
        .update(coupons)
        .set({ isActive: !row.isActive, updatedAt: new Date() })
        .where(eq(coupons.id, id));
      revalidateCoupons();
    }
  }

  redirect(safeReturn(formData, "/admin/cupones"));
}

export async function deleteCoupon(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const returnTo = "/admin/cupones";

  if (!UUID.test(id)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const [[coupon], [redemptions]] = await Promise.all([
    db
      .select({ id: coupons.id })
      .from(coupons)
      .where(eq(coupons.id, id))
      .limit(1),
    db
      .select({ value: count() })
      .from(couponRedemptions)
      .where(eq(couponRedemptions.couponId, id)),
  ]);

  if (!coupon) redirect(withParam(returnTo, "error", "not_found"));

  if (Number(redemptions?.value ?? 0) > 0) {
    await db
      .update(coupons)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(coupons.id, id));
    revalidateCoupons();
    redirect(withParam(returnTo, "error", "coupon_used"));
  }

  await db.delete(coupons).where(eq(coupons.id, id));
  revalidateCoupons();
  redirect(withParam(returnTo, "ok", "coupon_deleted"));
}
