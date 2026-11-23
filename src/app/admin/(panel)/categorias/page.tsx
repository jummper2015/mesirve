import { ArrowRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { toggleCategoryActive } from "@/app/actions/admin-catalog";
import { buttonStyles } from "@/components/ui/button";
import { getAdminCategories } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Categorías" };

const returnTo = "/admin/categorias";

function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
        isActive ? "bg-leaf/10 text-leaf" : "bg-cream text-muted",
      )}
    >
      {isActive ? "Activa" : "Inactiva"}
    </span>
  );
}

export default async function AdminCategoriesPage() {
  await requireAdmin();
  const categories = await getAdminCategories();
  const activeCount = categories.filter((category) => category.isActive).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
            Backoffice
          </p>
          <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
            Categorías
          </h1>
          <p className="mt-2 text-[13px] text-muted">
            {categories.length} categoría{categories.length === 1 ? "" : "s"} ·{" "}
            {activeCount} activa{activeCount === 1 ? "" : "s"}
          </p>
        </div>

        <Link
          href="/admin/categorias/nueva"
          className={cn(buttonStyles({ size: "md" }), "gap-1.5")}
        >
          <Plus className="size-4" strokeWidth={2} />
          Nueva categoría
        </Link>
      </div>

      {categories.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface px-6 py-16 text-center">
          <p className="font-display text-[20px] font-semibold text-ink">
            Todavía no hay categorías
          </p>
          <p className="mt-1 text-[13px] text-muted">
            Crea la primera para organizar el catálogo.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 hidden overflow-hidden rounded-card border border-line bg-surface md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Enlace</th>
                  <th className="px-4 py-3 text-right">Productos</th>
                  <th className="px-4 py-3 text-right">Orden</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr
                    key={category.id}
                    className="border-b border-line/70 text-[12.5px] last:border-0 hover:bg-cream/40"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <Link
                        href={`/admin/categorias/${category.id}`}
                        className="font-medium text-ink hover:text-brand"
                      >
                        {category.nameEs}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {category.nameEn}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span className="font-mono text-[11.5px] text-muted">
                        {category.slug}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right align-top tabular-nums text-ink">
                      {category.productCount}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top tabular-nums text-muted">
                      {category.sortOrder}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <ActiveBadge isActive={category.isActive} />
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center justify-end gap-2">
                        <form action={toggleCategoryActive}>
                          <input type="hidden" name="id" value={category.id} />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button
                            type="submit"
                            className="rounded-full px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                          >
                            {category.isActive ? "Desactivar" : "Activar"}
                          </button>
                        </form>
                        <Link
                          href={`/admin/categorias/${category.id}`}
                          aria-label={`Editar ${category.nameEs}`}
                          className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-ink/20 hover:text-ink"
                        >
                          <ArrowRight className="size-3.5" strokeWidth={2} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 space-y-3 md:hidden">
            {categories.map((category) => (
              <div
                key={category.id}
                className="rounded-card border border-line bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/categorias/${category.id}`}
                      className="block truncate text-[14px] font-semibold text-ink"
                    >
                      {category.nameEs}
                    </Link>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                      {category.slug}
                    </p>
                  </div>
                  <ActiveBadge isActive={category.isActive} />
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-line/70 pt-3">
                  <p className="text-[11.5px] text-muted">
                    {category.productCount} producto
                    {category.productCount === 1 ? "" : "s"} · orden{" "}
                    {category.sortOrder}
                  </p>
                  <form action={toggleCategoryActive}>
                    <input type="hidden" name="id" value={category.id} />
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <button
                      type="submit"
                      className="text-[11.5px] font-semibold text-brand"
                    >
                      {category.isActive ? "Desactivar" : "Activar"}
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
