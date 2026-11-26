import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PaymentMethodForm } from "@/components/admin/payment-method-form";
import { getAdminCurrencies } from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nuevo método de pago" };

export default async function NewPaymentMethodPage() {
  await requireAdmin();
  const currencies = await getAdminCurrencies();

  return (
    <div className="mx-auto max-w-[900px]">
      <Link
        href="/admin/operacion/pagos"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Métodos de pago
      </Link>

      <h1 className="mt-3 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Nuevo método de pago
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Define cómo paga el comprador, en qué moneda y qué datos debe ver.
      </p>

      <div className="mt-6">
        <PaymentMethodForm mode="create" currencies={currencies} />
      </div>
    </div>
  );
}
