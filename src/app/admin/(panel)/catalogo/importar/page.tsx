import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductImport } from "@/components/admin/product-import";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Importar productos" };

export default async function ImportProductsPage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-[900px]">
      <Link
        href="/admin/catalogo"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Catálogo
      </Link>

      <h1 className="mt-3 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Importar productos
      </h1>
      <p className="mt-2 max-w-[640px] text-[13px] leading-relaxed text-muted">
        Sube una hoja de cálculo en CSV para crear o actualizar el catálogo de
        una vez. Se valida todo antes de guardar: si una fila tiene un error, no
        se importa ninguna.
      </p>

      <div className="mt-6">
        <ProductImport />
      </div>
    </div>
  );
}
