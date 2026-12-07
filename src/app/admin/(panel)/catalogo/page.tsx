import { ExternalLink, Plus, Search, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  deleteProduct,
  toggleProductAvailability,
} from "@/app/actions/admin-catalog";
import { DeleteEntityButton } from "@/components/admin/delete-entity-button";
import { buttonStyles } from "@/components/ui/button";
import {
  getAdminCatalogCounts,
  getAdminCategories,
  getAdminProducts,
  type AdminProductRow,
} from "@/lib/admin-catalog";
import {
  PRODUCT_STATUS,
  type ProductStatusFilter,
} from "@/lib/admin-catalog-form";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Catálogo" };

function usd(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function ProductThumb({ row }: { row: AdminProductRow }) {
  if (row.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={row.imageUrl}
        alt=""
        loading="lazy"
        className="size-10 shrink-0 rounded-lg border border-line object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-lg bg-cream font-mono text-[10px] font-semibold text-muted"
    >
      {initials(row.nameEs)}
    </span>
  );
}

function readStatus(value: string | undefined): ProductStatusFilter {
  return value === "disponibles" || value === "agotados" || value === "ocultos"
    ? value
    : "todos";
}

function ProductStatusBadge({ row }: { row: AdminProductRow }) {
  if (!row.isActive) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-cream px-2.5 py-1 text-[10.5px] font-semibold text-muted">
        Oculto
      </span>
    );
  }

  if (!row.isAvailable) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-brand-soft px-2.5 py-1 text-[10.5px] font-semibold text-brand">
        Agotado
      </span>
    );
  }

  return (
    <span className="inline-flex whitespace-nowrap rounded-full bg-leaf/10 px-2.5 py-1 text-[10.5px] font-semibold text-leaf">
      Disponible
    </span>
  );
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    categoria?: string;
    estado?: string;
    ok?: string;
    error?: string;
  }>;
}) {
  await requireAdmin();

  const params = await searchParams;
  const query = params.q?.trim() || undefined;
  const categoryId = params.categoria || undefined;
  const status = readStatus(params.estado);

  const [rows, counts, categories] = await Promise.all([
    getAdminProducts({ query, category: categoryId, status }),
    getAdminCatalogCounts(),
    getAdminCategories(),
  ]);

  const hasFilters = Boolean(query || categoryId || status !== "todos");

  const returnParams = new URLSearchParams();
  if (query) returnParams.set("q", query);
  if (categoryId) returnParams.set("categoria", categoryId);
  if (status !== "todos") returnParams.set("estado", status);
  const returnTo = returnParams.size
    ? `/admin/catalogo?${returnParams.toString()}`
    : "/admin/catalogo";

  const categoryFilter = categories.find(
    (category) => category.id === categoryId,
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
            Backoffice
          </p>
          <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
            Catálogo
          </h1>
          <p className="mt-2 text-[13px] text-muted">
            {counts.total} producto{counts.total === 1 ? "" : "s"} ·{" "}
            {counts.available} disponible{counts.available === 1 ? "" : "s"} ·{" "}
            {counts.categories} categoría{counts.categories === 1 ? "" : "s"}
            {counts.unavailable > 0 ? (
              <>
                {" · "}
                <span className="font-semibold text-brand">
                  {counts.unavailable} agotado
                  {counts.unavailable === 1 ? "" : "s"}
                </span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/catalogo/importar"
            className={cn(
              buttonStyles({ variant: "outline", size: "md" }),
              "gap-1.5",
            )}
          >
            <Upload className="size-4" strokeWidth={2} />
            Importar
          </Link>
          <Link
            href="/admin/catalogo/nuevo"
            className={cn(buttonStyles({ size: "md" }), "gap-1.5")}
          >
            <Plus className="size-4" strokeWidth={2} />
            Nuevo producto
          </Link>
        </div>
      </div>

      {params.error === "product_has_orders" ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          El producto tiene pedidos asociados. Se ocultó y quedó agotado para no
          romper el historial.
        </p>
      ) : params.error === "product_in_use" ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          El producto forma parte de un combo. Se ocultó y quedó agotado para no
          dejar combos incompletos.
        </p>
      ) : params.error === "not_found" ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          No encontramos ese producto. Puede que ya se haya eliminado.
        </p>
      ) : params.ok === "product_deleted" ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          Producto eliminado.
        </p>
      ) : null}

      <form
        method="get"
        className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        {status !== "todos" ? (
          <input type="hidden" name="estado" value={status} />
        ) : null}

        <div className="flex h-10 flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3.5">
          <Search className="size-4 shrink-0 text-muted" strokeWidth={1.8} />
          <input
            name="q"
            defaultValue={query ?? ""}
            placeholder="Nombre o enlace"
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/70"
          />
        </div>

        <select
          name="categoria"
          defaultValue={categoryId ?? ""}
          className="h-10 rounded-full border border-line bg-surface px-3.5 text-[13px] text-ink outline-none"
        >
          <option value="">Todas las categorías</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.nameEs}
              {category.isActive ? "" : " (inactiva)"}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className={cn(buttonStyles({ variant: "secondary", size: "sm" }), "h-10")}
        >
          Filtrar
        </button>

        {hasFilters ? (
          <Link
            href="/admin/catalogo"
            className="inline-flex h-10 items-center px-2 text-[12px] font-medium text-muted transition-colors hover:text-ink"
          >
            Limpiar
          </Link>
        ) : null}
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {PRODUCT_STATUS.map((option) => {
          const chipParams = new URLSearchParams();
          if (query) chipParams.set("q", query);
          if (categoryId) chipParams.set("categoria", categoryId);
          if (option.value !== "todos") chipParams.set("estado", option.value);
          const href = chipParams.size
            ? `/admin/catalogo?${chipParams.toString()}`
            : "/admin/catalogo";

          return (
            <Link
              key={option.value}
              href={href}
              className={cn(
                "inline-flex items-center rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-colors",
                status === option.value
                  ? "border-ink bg-ink text-cream"
                  : "border-line bg-surface text-muted hover:border-ink/20 hover:text-ink",
              )}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface px-6 py-16 text-center">
          <p className="font-display text-[20px] font-semibold text-ink">
            {hasFilters ? "No hay productos con esos filtros" : "El catálogo está vacío"}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            {hasFilters
              ? "Prueba con otro nombre o quita los filtros."
              : "Crea el primer producto para que aparezca en la tienda."}
          </p>
          <div className="mt-5 flex justify-center">
            {hasFilters ? (
              <Link
                href="/admin/catalogo"
                className={cn(buttonStyles({ variant: "outline", size: "sm" }))}
              >
                Limpiar filtros
              </Link>
            ) : (
              <Link
                href="/admin/catalogo/nuevo"
                className={cn(buttonStyles({ size: "sm" }), "gap-1.5")}
              >
                <Plus className="size-3.5" strokeWidth={2} />
                Nuevo producto
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6 hidden overflow-hidden rounded-card border border-line bg-surface md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3">Producto</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3 text-right">Precio</th>
                  <th className="px-4 py-3 text-right">Orden</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-line/70 text-[12.5px] last:border-0 hover:bg-cream/40"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-3">
                        <ProductThumb row={row} />
                        <div className="min-w-0">
                          <Link
                            href={`/admin/catalogo/${row.id}`}
                            className="font-medium text-ink hover:text-brand"
                          >
                            {row.nameEs}
                          </Link>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            {row.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top text-muted">
                      {row.categoryName ?? "Sin categoría"}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top tabular-nums font-medium text-ink">
                      {usd(row.priceUsdCents)}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top tabular-nums text-muted">
                      {row.sortOrder}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <ProductStatusBadge row={row} />
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center justify-end gap-1">
                        <form action={toggleProductAvailability}>
                          <input type="hidden" name="id" value={row.id} />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button
                            type="submit"
                            className="rounded-full px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                          >
                            {row.isAvailable ? "Agotar" : "Reponer"}
                          </button>
                        </form>

                        <Link
                          href={`/catalogo/${row.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Ver ${row.nameEs} en la tienda`}
                          className="inline-flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-cream hover:text-ink"
                        >
                          <ExternalLink className="size-3.5" strokeWidth={1.8} />
                        </Link>

                        <Link
                          href={`/admin/catalogo/${row.id}`}
                          className="inline-flex h-8 items-center rounded-full border border-line px-3 text-[11.5px] font-medium text-ink transition-colors hover:border-ink/20 hover:bg-cream"
                        >
                          Editar
                        </Link>

                        <DeleteEntityButton
                          action={deleteProduct}
                          id={row.id}
                          returnTo={returnTo}
                          label=""
                          title={`¿Eliminar ${row.nameEs}?`}
                          description="Si tiene pedidos, se ocultará y quedará agotado. Si no, se borra de forma permanente."
                          className="size-8 px-0"
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 space-y-3 md:hidden">
            {rows.map((row) => (
              <div
                key={row.id}
                className="rounded-card border border-line bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <ProductThumb row={row} />
                    <div className="min-w-0">
                      <Link
                        href={`/admin/catalogo/${row.id}`}
                        className="block truncate text-[14px] font-semibold text-ink"
                      >
                        {row.nameEs}
                      </Link>
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {row.categoryName ?? "Sin categoría"}
                      </p>
                    </div>
                  </div>
                  <ProductStatusBadge row={row} />
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-line/70 pt-3">
                  <p className="text-[13px] font-semibold tabular-nums text-ink">
                    {usd(row.priceUsdCents)}
                  </p>
                  <div className="flex items-center gap-3">
                    <form action={toggleProductAvailability}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <button
                        type="submit"
                        className="text-[11.5px] font-semibold text-muted"
                      >
                        {row.isAvailable ? "Agotar" : "Reponer"}
                      </button>
                    </form>
                    <Link
                      href={`/admin/catalogo/${row.id}`}
                      className="text-[11.5px] font-semibold text-brand"
                    >
                      Editar
                    </Link>
                    <DeleteEntityButton
                      action={deleteProduct}
                      id={row.id}
                      returnTo={returnTo}
                      label="Eliminar"
                      title={`¿Eliminar ${row.nameEs}?`}
                      description="Si tiene pedidos, se ocultará y quedará agotado. Si no, se borra de forma permanente."
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {categoryFilter ? (
        <p className="mt-4 text-[11.5px] text-muted">
          Filtrando por <span className="font-medium text-ink">{categoryFilter.nameEs}</span>.
        </p>
      ) : null}
    </div>
  );
}
