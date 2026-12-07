import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ComboForm } from "@/components/admin/combo-form";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nuevo combo" };

export default async function NewComboPage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-[900px]">
      <Link
        href="/admin/combos"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Combos
      </Link>

      <h1 className="mt-3 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Nuevo combo
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Crea el combo y después añade sus productos o espacios. El precio se
        guarda en USD y el catálogo lo convierte a la moneda del comprador.
      </p>

      <div className="mt-6">
        <ComboForm mode="create" />
      </div>
    </div>
  );
}
