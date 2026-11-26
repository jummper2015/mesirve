import { ArrowRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { togglePaymentMethodActive } from "@/app/actions/admin-operations";
import { buttonStyles } from "@/components/ui/button";
import { getAdminPaymentMethods } from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";
import { paymentProviderLabel } from "@/lib/payment-providers";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Métodos de pago" };

const returnTo = "/admin/operacion/pagos";

function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
        isActive ? "bg-leaf/10 text-leaf" : "bg-cream text-muted",
      )}
    >
      {isActive ? "Activo" : "Inactivo"}
    </span>
  );
}

export default async function AdminPaymentMethodsPage() {
  await requireAdmin();
  const methods = await getAdminPaymentMethods();
  const activeCount = methods.filter((method) => method.isActive).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
            Operación
          </p>
          <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
            Métodos de pago
          </h1>
          <p className="mt-2 text-[13px] text-muted">
            {methods.length} método{methods.length === 1 ? "" : "s"} ·{" "}
            {activeCount} activo{activeCount === 1 ? "" : "s"}
          </p>
        </div>

        <Link
          href="/admin/operacion/pagos/nuevo"
          className={cn(buttonStyles({ size: "md" }), "gap-1.5")}
        >
          <Plus className="size-4" strokeWidth={2} />
          Nuevo método
        </Link>
      </div>

      <p className="mt-3 max-w-2xl text-[12px] leading-relaxed text-muted">
        El comprador elige el método en el checkout. Las instrucciones y los
        datos de cobro se muestran en el seguimiento del pedido.
      </p>

      {methods.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface px-6 py-16 text-center">
          <p className="font-display text-[20px] font-semibold text-ink">
            Todavía no hay métodos de pago
          </p>
          <p className="mt-1 text-[13px] text-muted">
            Crea el primero para que el comprador pueda pagar.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                <th className="px-4 py-3">Método</th>
                <th className="px-4 py-3">Moneda</th>
                <th className="px-4 py-3">Proveedor</th>
                <th className="px-4 py-3 text-right">Pagos</th>
                <th className="px-4 py-3 text-right">Orden</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {methods.map((method) => (
                <tr
                  key={method.id}
                  className="border-b border-line/70 text-[12.5px] last:border-0 hover:bg-cream/40"
                >
                  <td className="px-4 py-3.5 align-top">
                    <Link
                      href={`/admin/operacion/pagos/${method.id}`}
                      className="font-medium text-ink hover:text-brand"
                    >
                      {method.labelEs}
                    </Link>
                    <p className="mt-0.5 font-mono text-[10.5px] text-muted">
                      {method.code}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {method.requiresProof
                        ? "Pide comprobante"
                        : "Sin comprobante"}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-medium text-ink">{method.currency}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {method.countryCode ?? "Sin país"}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 align-top text-muted">
                    {paymentProviderLabel(method.provider)}
                  </td>
                  <td className="px-4 py-3.5 text-right align-top tabular-nums text-muted">
                    {method.paymentCount}
                  </td>
                  <td className="px-4 py-3.5 text-right align-top tabular-nums text-muted">
                    {method.sortOrder}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <ActiveBadge isActive={method.isActive} />
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="flex items-center justify-end gap-2">
                      <form action={togglePaymentMethodActive}>
                        <input type="hidden" name="id" value={method.id} />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <button
                          type="submit"
                          className="rounded-full px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                        >
                          {method.isActive ? "Desactivar" : "Activar"}
                        </button>
                      </form>
                      <Link
                        href={`/admin/operacion/pagos/${method.id}`}
                        aria-label={`Editar ${method.labelEs}`}
                        className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-ink/20 hover:text-ink"
                      >
                        <ArrowRight className="size-3.5" strokeWidth={2} />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
