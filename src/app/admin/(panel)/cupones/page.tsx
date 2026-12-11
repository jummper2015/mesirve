import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { toggleCouponActive } from "@/app/actions/admin-coupons";
import { buttonStyles } from "@/components/ui/button";
import { getAdminCoupons } from "@/lib/admin-coupons";
import { requireAdmin } from "@/lib/auth";
import { havanaToday } from "@/lib/havana";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Cupones" };

const ERROR_MESSAGES: Record<string, string> = {
  not_found: "No encontramos ese cupón. Puede que ya se haya eliminado.",
  coupon_used:
    "Ese cupón ya tiene canjes. No se borró: se desactivó para conservar el historial.",
};

const OK_MESSAGES: Record<string, string> = {
  coupon_deleted: "Cupón eliminado.",
};

function discountLabel(kind: "percent" | "fixed", value: number) {
  return kind === "percent"
    ? `${value / 100}%`
    : `$${(value / 100).toFixed(2)}`;
}

export default async function AdminCouponsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const [rows, { ok, error }] = await Promise.all([
    getAdminCoupons(),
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
            Cupones
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
            Códigos de descuento para compra anticipada o campañas. Se validan
            en el servidor al confirmar el pedido y nunca se acumulan con otro
            cupón.
          </p>
        </div>

        <Link
          href="/admin/cupones/nuevo"
          className={cn(buttonStyles({ size: "sm" }), "gap-2")}
        >
          <Plus className="size-4" strokeWidth={2.4} />
          Nuevo cupón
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
            Todavía no hay cupones
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
            Crea un código, define sus fechas y compártelo con tus clientes.
          </p>
          <Link
            href="/admin/cupones/nuevo"
            className={cn(buttonStyles({ size: "sm" }), "mt-4")}
          >
            Crear cupón
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[13px]">
              <thead className="border-b border-line bg-cream/50 text-[10.5px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Cupón</th>
                  <th className="px-4 py-3 font-semibold">Descuento</th>
                  <th className="px-4 py-3 font-semibold">Mínimo</th>
                  <th className="px-4 py-3 font-semibold">Fechas</th>
                  <th className="px-4 py-3 text-right font-semibold">Usos</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((coupon) => {
                  const inWindow =
                    coupon.startsOn <= today && today <= coupon.endsOn;
                  return (
                    <tr key={coupon.id} className="align-middle">
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/cupones/${coupon.id}`}
                          className="font-mono text-[13px] font-semibold text-ink hover:underline"
                        >
                          {coupon.code}
                        </Link>
                        {coupon.descriptionEs ? (
                          <p className="mt-0.5 max-w-[260px] truncate text-[11.5px] text-muted">
                            {coupon.descriptionEs}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {discountLabel(coupon.kind, coupon.value)}
                        {coupon.maxDiscountUsdCents ? (
                          <span className="ml-1 text-[11px]">
                            (tope ${(coupon.maxDiscountUsdCents / 100).toFixed(2)})
                          </span>
                        ) : null}
                        {coupon.bonusPoints > 0 ? (
                          <span className="ml-1 text-[11px] text-leaf">
                            · +{coupon.bonusPoints} pts
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {coupon.minSubtotalUsdCents > 0
                          ? `$${(coupon.minSubtotalUsdCents / 100).toFixed(2)}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11.5px] text-muted">
                        {coupon.startsOn} → {coupon.endsOn}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted">
                        {coupon.usedCount}
                        {coupon.maxUses ? ` / ${coupon.maxUses}` : ""}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-1 text-[10.5px] font-semibold",
                              coupon.isActive
                                ? "bg-leaf/10 text-leaf"
                                : "bg-muted/10 text-muted",
                            )}
                          >
                            {coupon.isActive ? "Activo" : "Pausado"}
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
                          <form action={toggleCouponActive}>
                            <input type="hidden" name="id" value={coupon.id} />
                            <input
                              type="hidden"
                              name="returnTo"
                              value="/admin/cupones"
                            />
                            <button
                              type="submit"
                              className="inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
                            >
                              {coupon.isActive ? "Pausar" : "Activar"}
                            </button>
                          </form>
                          <Link
                            href={`/admin/cupones/${coupon.id}`}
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
