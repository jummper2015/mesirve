import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CategoryForm } from "@/components/admin/category-form";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nueva categoría" };

export default async function NewCategoryPage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-[760px]">
      <Link
        href="/admin/categorias"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Categorías
      </Link>

      <h1 className="mt-3 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Nueva categoría
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Aparece como filtro en el catálogo. El enlace se genera desde el nombre
        y puedes ajustarlo.
      </p>

      <div className="mt-6">
        <CategoryForm mode="create" />
      </div>
    </div>
  );
}
