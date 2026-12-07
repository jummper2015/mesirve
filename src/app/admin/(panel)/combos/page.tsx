import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  toggleComboActive,
  toggleComboAvailability,
} from "@/app/actions/admin-combos";
import { ComboSettingsForm } from "@/components/admin/combo-settings-form";
import { buttonStyles } from "@/components/ui/button";
import { getAdminCombos, getComboSettings } from "@/lib/admin-combos";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Combos" };

function price(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

const ERROR_MESSAGES: Record<string, string> = {
  not_found: "No encontramos ese combo. Puede que ya se haya eliminado.",
  combo_has_orders:
    "Ese combo tiene pedidos asociados. No se borró: se ocultó y quedó agotado para conservar el historial.",
};

const OK_MESSAGES: Record<string, string> = {
  combo_deleted: "Combo eliminado.",
};

export default async function AdminCombosPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const [comboRows, settings, { ok, error }] = await Promise.all([
    getAdminCombos(),
    getComboSettings(),
    searchParams,
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            Catálogo
          </p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
            Combos
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
            Crea combos con precio fijo, define su contenido y deja que el
            cliente sume extras. Los combos armables usan espacios y opciones.
          </p>
        </div>

        <Link
          href="/admin/combos/nuevo"
          className={cn(buttonStyles({ size: "sm" }), "gap-2")}
        >
          <Plus className="size-4" strokeWidth={2.4} />
          Nuevo combo
        </Link>
      </div>

      {error && ERROR_MESSAGES[error] ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          {ERROR_MESSAGES[error]}
        </p>
      ) : null}

      {ok && OK_MESSAGES[ok] ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          {OK_MESSAGES[ok]}
        </p>
      ) : null}

      <div className="mt-6">
        <ComboSettingsForm
          customDiscountPercent={String(settings.customDiscountBps / 100)}
          customMinProducts={String(settings.customMinProducts)}
          customMaxProducts={String(settings.customMaxProducts)}
        />
      </div>

      {comboRows.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-surface px-5 py-12 text-center">
          <p className="font-display text-[22px] font-semibold text-ink">
            Todavía no hay combos
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
            Crea el primero para que aparezca en la tienda y en el home.
          </p>
          <Link
            href="/admin/combos/nuevo"
            className={cn(buttonStyles({ size: "sm" }), "mt-4")}
          >
            Crear combo
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-b border-line bg-cream/50 text-[10.5px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Combo</th>
                  <th className="px-4 py-3 font-semibold">Tipo</th>
                  <th className="px-4 py-3 text-right font-semibold">Precio</th>
                  <th className="px-4 py-3 text-right font-semibold">Productos</th>
                  <th className="px-4 py-3 text-right font-semibold">Pedidos</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {comboRows.map((combo) => (
                  <tr key={combo.id} className="align-middle">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/combos/${combo.id}`}
                        className="font-medium text-ink hover:underline"
                      >
                        {combo.nameEs}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-muted">
                        /combos/{combo.slug}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {combo.kind === "house" ? "De la casa" : "Armable"}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">
                      {price(combo.priceUsdCents)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted">
                      {combo.itemCount}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted">
                      {combo.orderCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={cn(
                            "rounded-full px-2 py-1 text-[10.5px] font-semibold",
                            combo.isActive
                              ? "bg-leaf/10 text-leaf"
                              : "bg-muted/10 text-muted",
                          )}
                        >
                          {combo.isActive ? "Visible" : "Oculto"}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-1 text-[10.5px] font-semibold",
                            combo.isAvailable
                              ? "bg-brand-soft text-brand"
                              : "bg-muted/10 text-muted",
                          )}
                        >
                          {combo.isAvailable ? "Disponible" : "Agotado"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <form action={toggleComboAvailability}>
                          <input type="hidden" name="id" value={combo.id} />
                          <input
                            type="hidden"
                            name="returnTo"
                            value="/admin/combos"
                          />
                          <button
                            type="submit"
                            className="inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                          >
                            {combo.isAvailable ? "Agotar" : "Reponer"}
                          </button>
                        </form>
                        <form action={toggleComboActive}>
                          <input type="hidden" name="id" value={combo.id} />
                          <input
                            type="hidden"
                            name="returnTo"
                            value="/admin/combos"
                          />
                          <button
                            type="submit"
                            className="inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                          >
                            {combo.isActive ? "Ocultar" : "Mostrar"}
                          </button>
                        </form>
                        <Link
                          href={`/admin/combos/${combo.id}`}
                          className="inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-medium text-brand transition-colors hover:bg-brand-soft"
                        >
                          Editar
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
