import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ZoneForm } from "@/components/admin/zone-form";
import { getAdminZone } from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = { title: "Editar zona" };

export default async function EditZonePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [zone, { ok }] = await Promise.all([
    getAdminZone(id),
    searchParams,
  ]);

  if (!zone) notFound();

  return (
    <div className="mx-auto max-w-[860px]">
      <Link
        href="/admin/operacion/zonas"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Zonas de entrega
      </Link>

      <div className="mt-3">
        <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
          {zone.name}
        </h1>
        <p className="mt-2 text-[12.5px] text-muted">
          {zone.orderCount} pedido{zone.orderCount === 1 ? "" : "s"} usan esta
          zona.
        </p>
      </div>

      {ok === "created" ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          Zona creada. Ya aparece en el checkout si está activa.
        </p>
      ) : null}

      <div className="mt-6">
        <ZoneForm
          mode="edit"
          values={{
            id: zone.id,
            name: zone.name,
            fee: (zone.feeUsdCents / 100).toFixed(2),
            sortOrder: String(zone.sortOrder),
            isActive: zone.isActive,
          }}
        />
      </div>
    </div>
  );
}
