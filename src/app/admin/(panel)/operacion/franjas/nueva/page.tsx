import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SlotForm } from "@/components/admin/slot-form";
import { havanaToday } from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nueva franja" };

export default async function NewSlotPage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-[860px]">
      <Link
        href="/admin/operacion/franjas"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Franjas de entrega
      </Link>

      <h1 className="mt-3 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Nueva franja
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Define el día, el horario y cuántos pedidos puedes entregar en esa
        franja.
      </p>

      <div className="mt-6">
        <SlotForm mode="create" today={havanaToday()} />
      </div>
    </div>
  );
}
