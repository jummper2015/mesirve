import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CouponForm } from "@/components/admin/coupon-form";
import { requireAdmin } from "@/lib/auth";
import { addDays, havanaToday } from "@/lib/havana";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nuevo cupón" };

export default async function NewCouponPage() {
  await requireAdmin();
  const today = havanaToday();

  return (
    <div>
      <Link
        href="/admin/cupones"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Cupones
      </Link>

      <div className="mt-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
          Comercio
        </p>
        <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
          Nuevo cupón
        </h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
          Define el código, el descuento y sus límites. El cliente lo aplica en
          el checkout y el servidor lo vuelve a validar.
        </p>
      </div>

      <div className="mt-6">
        <CouponForm
          mode="create"
          values={{
            id: "",
            code: "",
            descriptionEs: "",
            descriptionEn: "",
            kind: "percent",
            value: "10",
            bonusPoints: "0",
            minSubtotal: "0",
            maxDiscount: "",
            maxUses: "",
            maxUsesPerProfile: "1",
            startsOn: today,
            endsOn: addDays(today, 14),
            isActive: true,
          }}
        />
      </div>
    </div>
  );
}
