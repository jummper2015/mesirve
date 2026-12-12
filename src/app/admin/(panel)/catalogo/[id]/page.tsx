import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteProduct } from "@/app/actions/admin-catalog";
import { DeleteEntityButton } from "@/components/admin/delete-entity-button";
import { PackagingEditor } from "@/components/admin/packaging-editor";
import { ProductForm } from "@/components/admin/product-form";
import {
  getAdminPackaging,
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
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [product, categories, packaging, { ok, error }] = await Promise.all([
    getAdminProduct(id),
    getCategoryOptions(),
    getAdminPackaging(id),
    searchParams,
  ]);

  if (!product) notFound();

  const errors: Record<string, string> = {
    not_found: "No encontramos este producto. Puede que ya se haya eliminado.",
    product_has_orders:
      "Este producto tiene pedidos asociados. En lugar de borrarlo, se ocultó y se marcó como agotado para no romper el historial.",
    product_in_use:
      "Este producto forma parte de un combo. En lugar de borrarlo, se ocultó y se marcó como agotado para no dejar combos incompletos.",
    packaging_kind: "Elige caja, cesto, saco o tubo para la presentación.",
    name: "Revisa los nombres: no pueden quedar vacíos ni ser demasiado largos.",
    number: "Revisa las unidades y el orden. Deben ser números dentro del rango.",
    price: "Revisa el precio. Usa un formato como 12,00 o 12.00.",
    url: "La URL de la imagen no es válida.",
    unknown: "No se pudo guardar el cambio. Inténtalo de nuevo.",
  };

  const okMessages: Record<string, string> = {
    created: "Producto creado. Ya aparece en el catálogo si está disponible.",
    packaging_created: "Presentación añadida.",
    packaging_updated: "Presentación actualizada.",
    packaging_deleted: "Presentación eliminada.",
    product_deleted: "Producto eliminado.",
  };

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

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/catalogo/${product.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[12px] font-medium text-muted transition-colors hover:border-ink/20 hover:text-ink"
          >
            Ver en la tienda
            <ExternalLink className="size-3.5" strokeWidth={1.8} />
          </a>
          <DeleteEntityButton
            action={deleteProduct}
            id={product.id}
            returnTo={`/admin/catalogo/${product.id}`}
            title={`¿Eliminar ${product.nameEs}?`}
            description="Si el producto tiene pedidos, no se borrará: se ocultará y quedará agotado para conservar el historial. Si no tiene pedidos, se elimina de forma permanente."
          />
        </div>
      </div>

      {error && errors[error] ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          {errors[error]}
        </p>
      ) : null}

      {ok && okMessages[ok] ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          {okMessages[ok]}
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

      <div className="mt-6">
        <PackagingEditor
          productId={product.id}
          packaging={packaging}
          returnTo={`/admin/catalogo/${product.id}`}
        />
      </div>
    </div>
  );
}
