import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCategory } from "@/app/actions/admin-catalog";
import { CategoryForm } from "@/components/admin/category-form";
import { DeleteEntityButton } from "@/components/admin/delete-entity-button";
import { getAdminCategory } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = { title: "Editar categoría" };

export default async function EditCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [category, { ok, error }] = await Promise.all([
    getAdminCategory(id),
    searchParams,
  ]);

  if (!category) notFound();

  const errors: Record<string, string> = {
    not_found: "No encontramos esta categoría. Puede que ya se haya eliminado.",
    category_in_use:
      "Esta categoría tiene productos o combos asociados. En lugar de borrarla, se desactivó para no romper el catálogo.",
    name: "Revisa los nombres y descripciones.",
    number: "Revisa el orden. Debe ser un número dentro del rango.",
    url: "La URL de la portada no es válida.",
    unknown: "No se pudo eliminar la categoría. Inténtalo de nuevo.",
  };

  return (
    <div className="mx-auto max-w-[860px]">
      <Link
        href="/admin/categorias"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Categorías
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
            {category.nameEs}
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            {category.productCount} producto
            {category.productCount === 1 ? "" : "s"} ·{" "}
            <span className="font-mono">{category.slug}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/catalogo?categoria=${category.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[12px] font-medium text-muted transition-colors hover:border-ink/20 hover:text-ink"
          >
            Ver en el catálogo
            <ExternalLink className="size-3.5" strokeWidth={1.8} />
          </a>
          <DeleteEntityButton
            action={deleteCategory}
            id={category.id}
            returnTo={`/admin/categorias/${category.id}`}
            title={`¿Eliminar ${category.nameEs}?`}
            description="Si la categoría tiene productos o combos, no se borrará: se desactivará para conservar el catálogo. Si está vacía, se elimina de forma permanente."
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

      {ok === "created" ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          Categoría creada. Ya está disponible en el catálogo.
        </p>
      ) : null}

      <div className="mt-6">
        <CategoryForm
          mode="edit"
          values={{
            id: category.id,
            nameEs: category.nameEs,
            nameEn: category.nameEn,
            slug: category.slug,
            descriptionEs: category.descriptionEs ?? "",
            descriptionEn: category.descriptionEn ?? "",
            coverImageUrl: category.coverImageUrl ?? "",
            icon: category.icon ?? "",
            sortOrder: String(category.sortOrder),
            isActive: category.isActive,
          }}
        />
      </div>
    </div>
  );
}
