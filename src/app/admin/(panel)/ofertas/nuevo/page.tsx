import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { OfferForm } from "@/components/admin/offer-form";
import { requireAdmin } from "@/lib/auth";
import { havanaToday } from "@/lib/havana";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nueva oferta" };

export default async function NewOfferPage() {
  await requireAdmin();
  const today = havanaToday();

  return (
    <div>
      <Link
        href="/admin/ofertas"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Ofertas
      </Link>

      <div className="mt-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
          Comercio
        </p>
        <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
          Nueva oferta
        </h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
          Define el descuento y las fechas. Después de crearla podrás elegir qué
          productos entran.
        </p>
      </div>

      <div className="mt-6">
        <OfferForm
          mode="create"
          values={{
            id: "",
            slug: "",
            titleEs: "",
            titleEn: "",
            descriptionEs: "",
            descriptionEn: "",
            discountKind: "percent",
            discountValue: "15",
            pointsMultiplier: "1",
            startsOn: today,
            endsOn: today,
            sortOrder: "0",
            isActive: true,
          }}
        />
      </div>
    </div>
  );
}
