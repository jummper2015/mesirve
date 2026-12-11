import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { toggleOfferActive } from "@/app/actions/admin-offers";
import { buttonStyles } from "@/components/ui/button";
import { getAdminOffers } from "@/lib/admin-offers";
import { requireAdmin } from "@/lib/auth";
import { havanaToday } from "@/lib/havana";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Ofertas" };

const ERROR_MESSAGES: Record<string, string> = {
  not_found: "No encontramos esa oferta. Puede que ya se haya eliminado.",
};

const OK_MESSAGES: Record<string, string> = {
  offer_deleted: "Oferta eliminada.",
};

function windowLabel(startsOn: string, endsOn: string) {
  return `${startsOn} → ${endsOn}`;
}

export default async function AdminOffersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const [rows, { ok, error }] = await Promise.all([
    getAdminOffers(),
    searchParams,
  ]);
  const today = havanaToday();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            Comercio
          </p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
            Ofertas
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
            Descuentos con fecha de inicio y fin. El precio de oferta se aplica
            al catálogo, al carrito y al checkout; el multiplicador de puntos se
            usará al acreditar la compra.
          </p>
        </div>

        <Link
          href="/admin/ofertas/nuevo"
          className={cn(buttonStyles({ size: "sm" }), "gap-2")}
        >
          <Plus className="size-4" strokeWidth={2.4} />
          Nueva oferta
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

      {rows.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-surface px-5 py-12 text-center">
          <p className="font-display text-[22px] font-semibold text-ink">
            Todavía no hay ofertas
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
            Crea una oferta, asígnale productos y aparecerá en el home y en
            `/ofertas` mientras esté vigente.
          </p>
          <Link
            href="/admin/ofertas/nuevo"
            className={cn(buttonStyles({ size: "sm" }), "mt-4")}
          >
            Crear oferta
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-b border-line bg-cream/50 text-[10.5px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Oferta</th>
                  <th className="px-4 py-3 font-semibold">Descuento</th>
                  <th className="px-4 py-3 font-semibold">Fechas</th>
                  <th className="px-4 py-3 text-right font-semibold">Productos</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((offer) => {
                  const inWindow =
                    offer.startsOn <= today && today <= offer.endsOn;
                  return (
                    <tr key={offer.id} className="align-middle">
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/ofertas/${offer.id}`}
                          className="font-medium text-ink hover:underline"
                        >
                          {offer.titleEs}
                        </Link>
                        <p className="mt-0.5 font-mono text-[11px] text-muted">
                          /ofertas#{offer.slug}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {offer.discountKind === "percent"
                          ? `${offer.discountValue / 100}%`
                          : `$${(offer.discountValue / 100).toFixed(2)}`}
                        <span className="ml-1.5 text-[11px]">
                          {offer.bonusPoints > 0
                            ? `· +${offer.bonusPoints} puntos`
                            : ""}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11.5px] text-muted">
                        {windowLabel(offer.startsOn, offer.endsOn)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted">
                        {offer.productCount}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-1 text-[10.5px] font-semibold",
                              offer.isActive
                                ? "bg-leaf/10 text-leaf"
                                : "bg-muted/10 text-muted",
                            )}
                          >
                            {offer.isActive ? "Activa" : "Pausada"}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-1 text-[10.5px] font-semibold",
                              inWindow
                                ? "bg-brand-soft text-brand"
                                : "bg-muted/10 text-muted",
                            )}
                          >
                            {inWindow ? "Vigente" : "Fuera de fecha"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <form action={toggleOfferActive}>
                            <input type="hidden" name="id" value={offer.id} />
                            <input
                              type="hidden"
                              name="returnTo"
                              value="/admin/ofertas"
                            />
                            <button
                              type="submit"
                              className="inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                            >
                              {offer.isActive ? "Pausar" : "Activar"}
                            </button>
                          </form>
                          <Link
                            href={`/admin/ofertas/${offer.id}`}
                            className="inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-medium text-brand transition-colors hover:bg-brand-soft"
                          >
                            Editar
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
