import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SlotForm } from "@/components/admin/slot-form";
import { getAdminSlot, havanaToday } from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

export const metadata: Metadata = { title: "Editar franja" };

export default async function EditSlotPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [slot, { ok }] = await Promise.all([
    getAdminSlot(id),
    searchParams,
  ]);

  if (!slot) notFound();

  const formattedDate = dateFmt.format(
    new Date(`${slot.deliveryDate}T12:00:00Z`),
  );
  const label =
    formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);

  return (
    <div className="mx-auto max-w-[860px]">
      <Link
        href="/admin/operacion/franjas"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Franjas de entrega
      </Link>

      <div className="mt-3">
        <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
          {label}
        </h1>
        <p className="mt-2 text-[12.5px] text-muted">
          {slot.startTime.slice(0, 5)}–{slot.endTime.slice(0, 5)} ·{" "}
          {slot.taken}/{slot.capacity} pedidos
        </p>
      </div>

      {ok === "created" ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          Franja creada. Ya aparece en el checkout si está activa y tiene cupo.
        </p>
      ) : null}

      <div className="mt-6">
        <SlotForm
          mode="edit"
          today={havanaToday()}
          values={{
            id: slot.id,
            date: slot.deliveryDate,
            start: slot.startTime,
            end: slot.endTime,
            capacity: String(slot.capacity),
            taken: slot.taken,
            isActive: slot.isActive,
          }}
        />
      </div>
    </div>
  );
}
