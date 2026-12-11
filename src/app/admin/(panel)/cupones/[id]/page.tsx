import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCoupon } from "@/app/actions/admin-coupons";
import { CouponForm } from "@/components/admin/coupon-form";
import { DeleteEntityButton } from "@/components/admin/delete-entity-button";
import { getAdminCoupon } from "@/lib/admin-coupons";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = { title: "Editar cupón" };

const ERRORS: Record<string, string> = {
  not_found: "No encontramos este cupón. Puede que ya se haya eliminado.",
  code: "El código debe tener entre 3 y 32 caracteres: letras, números, guion o guion bajo.",
  code_taken: "Ya existe un cupón con ese código.",
  description: "Las descripciones no pueden superar los 300 caracteres.",
  kind: "Elige si el descuento es un porcentaje o un importe fijo.",
  value: "Revisa el valor: porcentaje entre 1 y 90, o importe válido.",
  limits: "Revisa los límites de uso: deben ser números enteros válidos.",
  dates: "Revisa las fechas: la salida no puede ser anterior a la entrada.",
  coupon_used:
    "Este cupón ya tiene canjes. No se puede borrar sin perder historial.",
  unknown: "No se pudo guardar el cambio. Inténtalo de nuevo.",
};

const OK: Record<string, string> = {
  created: "Cupón creado. Ya se puede usar en el checkout.",
};

export default async function AdminCouponDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [coupon, { ok, error }] = await Promise.all([
    getAdminCoupon(id),
    searchParams,
  ]);

  if (!coupon) notFound();

  return (
    <div>
      <Link
        href="/admin/cupones"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Cupones
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            Comercio
          </p>
          <h1 className="mt-1 font-mono text-[30px] font-semibold leading-none tracking-tight text-ink">
            {coupon.code}
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            {coupon.startsOn} → {coupon.endsOn} · {coupon.usedCount} usos
            {coupon.maxUses ? ` de ${coupon.maxUses}` : ""} ·{" "}
            {coupon.redemptionCount} canjes
          </p>
        </div>

        <DeleteEntityButton
          action={deleteCoupon}
          id={coupon.id}
          returnTo="/admin/cupones"
          title="Eliminar cupón"
          description="Si el cupón ya tiene canjes se desactivará en lugar de borrarse, para conservar el historial."
        />
      </div>

      {error && ERRORS[error] ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          {ERRORS[error]}
        </p>
      ) : null}

      {ok && OK[ok] ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          {OK[ok]}
        </p>
      ) : null}

      <div className="mt-6">
        <CouponForm
          mode="edit"
          values={{
            id: coupon.id,
            code: coupon.code,
            descriptionEs: coupon.descriptionEs ?? "",
            descriptionEn: coupon.descriptionEn ?? "",
            kind: coupon.kind,
            value:
              coupon.kind === "percent"
                ? String(coupon.value / 100)
                : (coupon.value / 100).toFixed(2),
            bonusPoints: String(coupon.bonusPoints),
            minSubtotal: (coupon.minSubtotalUsdCents / 100).toFixed(2),
            maxDiscount:
              coupon.maxDiscountUsdCents != null
                ? (coupon.maxDiscountUsdCents / 100).toFixed(2)
                : "",
            maxUses: coupon.maxUses != null ? String(coupon.maxUses) : "",
            maxUsesPerProfile: String(coupon.maxUsesPerProfile),
            startsOn: coupon.startsOn,
            endsOn: coupon.endsOn,
            isActive: coupon.isActive,
          }}
        />
      </div>
    </div>
  );
}
