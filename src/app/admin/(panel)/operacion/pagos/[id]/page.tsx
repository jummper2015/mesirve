import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaymentMethodForm } from "@/components/admin/payment-method-form";
import {
  getAdminCurrencies,
  getAdminPaymentMethod,
} from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";
import { readPaymentDetails } from "@/lib/payment-details";

export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = { title: "Editar método de pago" };

export default async function EditPaymentMethodPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [method, currencies, { ok }] = await Promise.all([
    getAdminPaymentMethod(id),
    getAdminCurrencies(),
    searchParams,
  ]);

  if (!method) notFound();

  const details = readPaymentDetails(method.accountData);

  return (
    <div className="mx-auto max-w-[900px]">
      <Link
        href="/admin/operacion/pagos"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Métodos de pago
      </Link>

      <div className="mt-3">
        <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
          {method.labelEs}
        </h1>
        <p className="mt-2 text-[12.5px] text-muted">
          <span className="font-mono">{method.code}</span> ·{" "}
          {method.paymentCount} pago{method.paymentCount === 1 ? "" : "s"}{" "}
          registrado{method.paymentCount === 1 ? "" : "s"}
        </p>
      </div>

      {ok === "created" ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          Método creado. Ya aparece en el checkout si está activo.
        </p>
      ) : null}

      <div className="mt-6">
        <PaymentMethodForm
          mode="edit"
          currencies={currencies}
          values={{
            id: method.id,
            code: method.code,
            countryCode: method.countryCode ?? "",
            currency: method.currency,
            provider: method.provider,
            labelEs: method.labelEs,
            labelEn: method.labelEn,
            instructionsEs: method.instructionsEs ?? "",
            instructionsEn: method.instructionsEn ?? "",
            detailsEs: details.es ?? "",
            detailsEn: details.en ?? "",
            requiresProof: method.requiresProof,
            isActive: method.isActive,
            sortOrder: String(method.sortOrder),
          }}
        />
      </div>
    </div>
  );
}
