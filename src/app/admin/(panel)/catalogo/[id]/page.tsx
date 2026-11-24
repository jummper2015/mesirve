import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import {
  getAdminProduct,
  getCategoryOptions,
} from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Havana",
});

export const metadata: Metadata = { title: "Editar producto" };

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [product, categories, { ok }] = await Promise.all([
    getAdminProduct(id),
    getCategoryOptions(),
    searchParams,
  ]);

  if (!product) notFound();

  return (
    <div className="mx-auto max-w-[900px]">
      <Link
        href="/admin/catalogo"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Catálogo
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
            {product.nameEs}
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            <span className="font-mono">{product.slug}</span> · actualizado{" "}
            {dateFmt.format(product.updatedAt)}
          </p>
        </div>

        <a
          href={`/catalogo/${product.slug}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[12px] font-medium text-muted transition-colors hover:border-ink/20 hover:text-ink"
        >
          Ver en la tienda
          <ExternalLink className="size-3.5" strokeWidth={1.8} />
        </a>
      </div>

      {ok === "created" ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          Producto creado. Ya aparece en el catálogo si está disponible.
        </p>
      ) : null}

      <div className="mt-6">
        <ProductForm
          mode="edit"
          categories={categories}
          values={{
            id: product.id,
            slug: product.slug,
            nameEs: product.nameEs,
            nameEn: product.nameEn,
            descriptionEs: product.descriptionEs ?? "",
            descriptionEn: product.descriptionEn ?? "",
            price: (product.priceUsdCents / 100).toFixed(2),
            compareAt:
              product.compareAtPriceUsdCents === null
                ? ""
                : (product.compareAtPriceUsdCents / 100).toFixed(2),
            imageUrl: product.imageUrl ?? "",
            categoryId: product.categoryId ?? "",
            maxPerOrder:
              product.maxPerOrder === null ? "" : String(product.maxPerOrder),
            prepMinutes:
              product.prepMinutes === null ? "" : String(product.prepMinutes),
            sortOrder: String(product.sortOrder),
            isActive: product.isActive,
            isAvailable: product.isAvailable,
          }}
        />
      </div>
    </div>
  );
}
