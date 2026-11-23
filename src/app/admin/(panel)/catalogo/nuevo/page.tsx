import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { getCategoryOptions } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await getCategoryOptions();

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
        Nuevo producto
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        El precio se guarda en USD y el catálogo lo convierte a la moneda del
        comprador. Puedes crearlo agotado y reponerlo después.
      </p>

      <div className="mt-6">
        <ProductForm mode="create" categories={categories} />
      </div>
    </div>
  );
}
