import { ArrowRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { toggleZoneActive } from "@/app/actions/admin-operations";
import { buttonStyles } from "@/components/ui/button";
import { getAdminZones } from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Zonas de entrega" };

const returnTo = "/admin/operacion/zonas";

function usd(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
        isActive ? "bg-leaf/10 text-leaf" : "bg-cream text-muted",
      )}
    >
      {isActive ? "Activa" : "Inactiva"}
    </span>
  );
}

export default async function AdminZonesPage() {
  await requireAdmin();
  const zones = await getAdminZones();
  const activeCount = zones.filter((zone) => zone.isActive).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
            Operación
          </p>
          <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
            Zonas de entrega
          </h1>
          <p className="mt-2 text-[13px] text-muted">
            {zones.length} zona{zones.length === 1 ? "" : "s"} · {activeCount}{" "}
            activa{activeCount === 1 ? "" : "s"}
          </p>
        </div>

        <Link
          href="/admin/operacion/zonas/nueva"
          className={cn(buttonStyles({ size: "md" }), "gap-1.5")}
        >
          <Plus className="size-4" strokeWidth={2} />
          Nueva zona
        </Link>
      </div>

      <p className="mt-3 max-w-2xl text-[12px] leading-relaxed text-muted">
        La tarifa se suma al total del pedido. Las zonas no se borran porque los
        pedidos las referencian: se desactivan para ocultarlas del checkout.
      </p>

      {zones.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface px-6 py-16 text-center">
          <p className="font-display text-[20px] font-semibold text-ink">
            Todavía no hay zonas
          </p>
          <p className="mt-1 text-[13px] text-muted">
            Crea la primera para que el comprador pueda elegir dónde entregar.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                <th className="px-4 py-3">Zona</th>
                <th className="px-4 py-3 text-right">Tarifa</th>
                <th className="px-4 py-3 text-right">Pedidos</th>
                <th className="px-4 py-3 text-right">Orden</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {zones.map((zone) => (
                <tr
                  key={zone.id}
                  className="border-b border-line/70 text-[12.5px] last:border-0 hover:bg-cream/40"
                >
                  <td className="px-4 py-3.5 align-top">
                    <Link
                      href={`/admin/operacion/zonas/${zone.id}`}
                      className="font-medium text-ink hover:text-brand"
                    >
                      {zone.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 text-right align-top tabular-nums text-ink">
                    {usd(zone.feeUsdCents)}
                  </td>
                  <td className="px-4 py-3.5 text-right align-top tabular-nums text-muted">
                    {zone.orderCount}
                  </td>
                  <td className="px-4 py-3.5 text-right align-top tabular-nums text-muted">
                    {zone.sortOrder}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <ActiveBadge isActive={zone.isActive} />
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="flex items-center justify-end gap-2">
                      <form action={toggleZoneActive}>
                        <input type="hidden" name="id" value={zone.id} />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <button
                          type="submit"
                          className="rounded-full px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                        >
                          {zone.isActive ? "Desactivar" : "Activar"}
                        </button>
                      </form>
                      <Link
                        href={`/admin/operacion/zonas/${zone.id}`}
                        aria-label={`Editar ${zone.name}`}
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
