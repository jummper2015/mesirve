import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ZoneForm } from "@/components/admin/zone-form";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nueva zona" };

export default async function NewZonePage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-[860px]">
      <Link
        href="/admin/operacion/zonas"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Zonas de entrega
      </Link>

      <h1 className="mt-3 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Nueva zona
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Define el municipio o área y cuánto cuesta entregar allí.
      </p>

      <div className="mt-6">
        <ZoneForm mode="create" />
      </div>
    </div>
  );
}
