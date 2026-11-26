import { ArrowRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { toggleSlotActive } from "@/app/actions/admin-operations";
import { buttonStyles } from "@/components/ui/button";
import {
  getAdminSlots,
  havanaNow,
  slotCanBeOrdered,
} from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Franjas de entrega" };

const returnTo = "/admin/operacion/franjas";

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function slotDateLabel(date: string) {
  return dateFmt.format(new Date(`${date}T12:00:00Z`));
}

function StatusBadge({
  isActive,
  full,
  isPast,
  isOpen,
}: {
  isActive: boolean;
  full: boolean;
  isPast: boolean;
  isOpen: boolean;
}) {
  if (isPast) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-cream px-2.5 py-1 text-[10.5px] font-semibold text-muted">
        Finalizada
      </span>
    );
  }

  if (!isActive) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-cream px-2.5 py-1 text-[10.5px] font-semibold text-muted">
        Inactiva
      </span>
    );
  }

  if (!isOpen) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-brand-soft px-2.5 py-1 text-[10.5px] font-semibold text-brand">
        En curso
      </span>
    );
  }

  if (full) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-brand-soft px-2.5 py-1 text-[10.5px] font-semibold text-brand">
        Llena
      </span>
    );
  }

  return (
    <span className="inline-flex whitespace-nowrap rounded-full bg-leaf/10 px-2.5 py-1 text-[10.5px] font-semibold text-leaf">
      Con cupo
    </span>
  );
}

export default async function AdminSlotsPage() {
  await requireAdmin();
  const slots = await getAdminSlots();
  const now = havanaNow();
  const todayCount = slots.filter(
    (slot) => slot.deliveryDate === now.date,
  ).length;
  const withRoom = slots.filter(
    (slot) =>
      slot.isActive &&
      slot.taken < slot.capacity &&
      slotCanBeOrdered(slot, now),
  ).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
            Operación
          </p>
          <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
            Franjas de entrega
          </h1>
          <p className="mt-2 text-[13px] text-muted">
            {slots.length} franja{slots.length === 1 ? "" : "s"} desde hoy ·{" "}
            {withRoom} con cupo · {todayCount} para hoy
          </p>
        </div>

        <Link
          href="/admin/operacion/franjas/nueva"
          className={cn(buttonStyles({ size: "md" }), "gap-1.5")}
        >
          <Plus className="size-4" strokeWidth={2} />
          Nueva franja
        </Link>
      </div>

      <p className="mt-3 max-w-2xl text-[12px] leading-relaxed text-muted">
        Una franja llena o inactiva deja de aparecer en el checkout. Los pedidos
        ya creados conservan su horario.
      </p>

      {slots.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface px-6 py-16 text-center">
          <p className="font-display text-[20px] font-semibold text-ink">
            No hay franjas próximas
          </p>
          <p className="mt-1 text-[13px] text-muted">
            Crea la primera para que el comprador pueda elegir un horario.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                <th className="px-4 py-3">Día</th>
                <th className="px-4 py-3">Horario</th>
                <th className="px-4 py-3">Cupos</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {slots.map((slot) => {
                const remaining = Math.max(0, slot.capacity - slot.taken);
                const usedPercent =
                  slot.capacity > 0
                    ? Math.min(100, (slot.taken / slot.capacity) * 100)
                    : 100;
                const full = remaining === 0;
                const isOpen = slotCanBeOrdered(slot, now);

                return (
                  <tr
                    key={slot.id}
                    className={cn(
                      "border-b border-line/70 text-[12.5px] last:border-0 hover:bg-cream/40",
                      slot.isPast && "opacity-60",
                    )}
                  >
                    <td className="px-4 py-3.5 align-top">
                      <Link
                        href={`/admin/operacion/franjas/${slot.id}`}
                        className="font-medium text-ink hover:text-brand"
                      >
                        {slotDateLabel(slot.deliveryDate)}
                      </Link>
                      <p className="mt-0.5 font-mono text-[10.5px] text-muted">
                        {slot.deliveryDate}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top tabular-nums text-ink">
                      {slot.startTime.slice(0, 5)}–{slot.endTime.slice(0, 5)}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums text-ink">
                          {slot.taken}/{slot.capacity}
                        </span>
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-cream">
                          <span
                            className={cn(
                              "block h-full rounded-full",
                              full ? "bg-brand" : "bg-leaf",
                            )}
                            style={{ width: `${usedPercent}%` }}
                          />
                        </span>
                      </div>
                      <p className="mt-1 text-[10.5px] text-muted">
                        {remaining} cupo{remaining === 1 ? "" : "s"} disponible
                        {remaining === 1 ? "" : "s"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge
                        isActive={slot.isActive}
                        full={full}
                        isPast={slot.isPast}
                        isOpen={isOpen}
                      />
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center justify-end gap-2">
                        <form action={toggleSlotActive}>
                          <input type="hidden" name="id" value={slot.id} />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button
                            type="submit"
                            className="rounded-full px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                          >
                            {slot.isActive ? "Desactivar" : "Activar"}
                          </button>
                        </form>
                        <Link
                          href={`/admin/operacion/franjas/${slot.id}`}
                          aria-label={`Editar franja ${slot.deliveryDate} ${slot.startTime}`}
                          className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-ink/20 hover:text-ink"
                        >
                          <ArrowRight className="size-3.5" strokeWidth={2} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
