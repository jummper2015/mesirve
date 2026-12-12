import { ArrowLeft, ArrowUpRight, Coins, UsersRound, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminUserDetail } from "@/lib/admin-users";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUS_BADGE, ORDER_STATUS_LABELS } from "@/lib/order-status";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Usuario" };

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Havana",
});

const dateTimeFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Havana",
});

const POINT_REASON: Record<string, string> = {
  order_earned: "Puntos por pedido",
  order_redeemed: "Canje en pedido",
  order_refund: "Devolución de pedido",
  referral_bonus: "Bono por referido",
  referee_welcome: "Bienvenida del referido",
  redemption_request: "Solicitud de canje",
  redemption_refund: "Devolución de canje",
  manual_adjustment: "Ajuste manual",
  expired: "Puntos vencidos",
};

const MANAGER_REASON: Record<string, string> = {
  commission: "Comisión",
  commission_reversal: "Reverso de comisión",
  payout_request: "Solicitud de cobro",
  payout_refund: "Devolución de cobro",
  manual_adjustment: "Ajuste manual",
};

function usd(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function cup(amount: number) {
  return `${new Intl.NumberFormat("es-CU").format(amount)} CUP`;
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-card border border-line bg-surface px-4 py-3.5">
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
        {label}
      </p>
      <p className="mt-1 font-display text-[24px] font-semibold tabular-nums leading-none text-ink">
        {value}
      </p>
      {hint ? <p className="mt-1 text-[11px] text-muted">{hint}</p> : null}
    </div>
  );
}

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  const detail = await getAdminUserDetail(id);
  if (!detail) notFound();

  const { profile, stats, referrer, tree, points, orders, favorites, reviews, manager } =
    detail;

  const role = profile.isAdmin
    ? "Admin"
    : profile.isManager
      ? "Gestor"
      : "Cliente";

  return (
    <div>
      <Link
        href="/admin/usuarios"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Usuarios
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
              {profile.fullName ?? profile.email}
            </h1>
            <span className="rounded-full bg-cream px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
              {role}
            </span>
          </div>
          <p className="mt-1.5 text-[13px] text-muted">{profile.email}</p>
          <p className="mt-1 text-[11.5px] text-muted">
            Alta {dateFmt.format(profile.createdAt)}
            {profile.phone ? ` · ${profile.phone}` : ""}
            {profile.countryCode ? ` · ${profile.countryCode}` : ""}
          </p>
          {referrer ? (
            <p className="mt-1 text-[11.5px] text-muted">
              Referido por{" "}
              <Link
                href={`/admin/usuarios/${referrer.id}`}
                className="font-medium text-brand hover:text-brand-deep"
              >
                {referrer.fullName ?? referrer.email}
              </Link>
            </p>
          ) : null}
        </div>

        {manager ? (
          <div className="rounded-card border border-brand/20 bg-brand-soft/40 px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-brand">
              Saldo por cobrar
            </p>
            <p className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-ink">
              {cup(manager.balanceCup)}
            </p>
            <p className="mt-1 text-[10.5px] text-muted">
              {manager.commissions} comisión
              {manager.commissions === 1 ? "" : "es"} · cobrado{" "}
              {cup(manager.paidCup)}
            </p>
          </div>
        ) : null}
      </div>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Compras pagadas"
          value={stats.paidOrders}
          hint={`${stats.ordersCount} pedido${stats.ordersCount === 1 ? "" : "s"} en total`}
        />
        <StatCard label="Gasto" value={usd(stats.spentUsdCents)} />
        <StatCard
          label="Ticket medio"
          value={usd(stats.averageOrderUsdCents)}
        />
        <StatCard
          label="Puntos"
          value={stats.pointsBalance}
          hint={`${stats.pointsEarned} ganados · ${stats.pointsSpent} usados`}
        />
        <StatCard
          label="Referidos"
          value={stats.directReferrals}
          hint={`${stats.treeSize} en el árbol · ${stats.treeBuyers} compraron`}
        />
      </section>

      {stats.lastOrderAt ? (
        <p className="mt-3 text-[11.5px] text-muted">
          Primera compra {stats.firstOrderAt ? dateFmt.format(stats.firstOrderAt) : "—"} ·
          última compra {dateFmt.format(stats.lastOrderAt)} ·{" "}
          {stats.deliveredOrders} entregado
          {stats.deliveredOrders === 1 ? "" : "s"} ·{" "}
          {stats.cancelledOrders} cancelado
          {stats.cancelledOrders === 1 ? "" : "s"}
        </p>
      ) : null}

      <section className="mt-7 rounded-card border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[20px] font-semibold tracking-tight text-ink">
              <UsersRound className="size-4.5 text-brand" strokeWidth={1.8} />
              Árbol de referidos
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              {stats.treeSize} persona{stats.treeSize === 1 ? "" : "s"} en{" "}
              {stats.treeSize === 0 ? "0" : "hasta 6"} niveles ·{" "}
              {stats.treeBuyers} con compras · {stats.treeActive} activas en 90
              días.
            </p>
          </div>
        </div>

        {tree.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line bg-cream/40 px-4 py-6 text-center text-[12.5px] text-muted">
            Este usuario todavía no ha traído referidos.
          </p>
        ) : (
          <ul className="mt-4 space-y-1.5">
            {tree.map((node) => (
              <li
                key={node.id}
                style={{ marginLeft: `${Math.min(node.depth - 1, 6) * 18}px` }}
                className="rounded-xl border border-line bg-cream/30 px-3.5 py-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/usuarios/${node.id}`}
                      className="text-[12.5px] font-medium text-ink hover:text-brand"
                    >
                      {node.fullName ?? node.email}
                    </Link>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      Nivel {node.depth} · {node.email}
                      {node.isManager ? " · Gestor" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-muted">
                    <span>
                      {node.paidOrders} compra
                      {node.paidOrders === 1 ? "" : "s"}
                    </span>
                    <span className="tabular-nums text-ink">
                      {usd(node.spentUsdCents)}
                    </span>
                    <span>
                      {node.lastOrderAt
                        ? dateFmt.format(node.lastOrderAt)
                        : "sin compras"}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-7 grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line bg-cream/50 px-5 py-3">
            <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
              Últimos pedidos
            </h2>
          </div>
          {orders.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">
              Todavía no hay pedidos.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {orders.map((order) => (
                <li
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                >
                  <div>
                    <Link
                      href={`/admin/pedidos/${order.id}`}
                      className="text-[12.5px] font-medium text-ink hover:text-brand"
                    >
                      {order.code}
                    </Link>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {dateTimeFmt.format(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[10px] font-semibold",
                        ORDER_STATUS_BADGE[order.status],
                      )}
                    >
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                    <span className="font-mono text-[12px] font-semibold tabular-nums text-ink">
                      {usd(order.totalUsdCents)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line bg-cream/50 px-5 py-3">
            <h2 className="flex items-center gap-2 font-display text-[19px] font-semibold tracking-tight text-ink">
              <Coins className="size-4 text-leaf" strokeWidth={1.8} />
              Movimientos de puntos
            </h2>
          </div>
          {points.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">
              Sin movimientos de puntos.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {points.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-ink">
                      {POINT_REASON[row.reason] ?? row.reason}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {dateTimeFmt.format(row.createdAt)}
                      {row.orderCode ? ` · ${row.orderCode}` : ""}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-[12px] font-semibold tabular-nums",
                      row.delta >= 0 ? "text-leaf" : "text-brand",
                    )}
                  >
                    {row.delta >= 0 ? "+" : ""}
                    {row.delta}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-7 grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line bg-cream/50 px-5 py-3">
            <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
              Favoritos
            </h2>
          </div>
          {favorites.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">
              Sin favoritos guardados.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {favorites.map((row) => (
                <li
                  key={row.productId}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <Link
                    href={`/catalogo/${row.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[12.5px] font-medium text-ink hover:text-brand"
                  >
                    {row.nameEs}
                  </Link>
                  <span className="text-[10.5px] text-muted">
                    {dateFmt.format(row.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line bg-cream/50 px-5 py-3">
            <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
              Reseñas
            </h2>
          </div>
          {reviews.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">
              Sin reseñas.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {reviews.map((row) => (
                <li key={row.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[12.5px] font-medium text-ink">
                      {row.productName}
                    </p>
                    <span className="text-[11px] font-semibold text-brand">
                      {row.rating}/5
                    </span>
                  </div>
                  {row.comment ? (
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                      {row.comment}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {manager ? (
        <section className="mt-7 overflow-hidden rounded-card border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/50 px-5 py-3">
            <h2 className="flex items-center gap-2 font-display text-[19px] font-semibold tracking-tight text-ink">
              <Wallet className="size-4 text-brand" strokeWidth={1.8} />
              Comisiones del gestor
            </h2>
            <Link
              href={`/admin/gestores/${profile.id}`}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand hover:text-brand-deep"
            >
              Ver ficha de gestor
              <ArrowUpRight className="size-3.5" strokeWidth={2} />
            </Link>
          </div>

          <div className="grid gap-3 px-5 py-4 sm:grid-cols-3">
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-muted">
                Ganado
              </p>
              <p className="mt-1 font-mono text-[16px] font-semibold text-ink">
                {cup(manager.earnedCup)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-muted">
                Cobrado
              </p>
              <p className="mt-1 font-mono text-[16px] font-semibold text-ink">
                {cup(manager.paidCup)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-muted">
                Disponible
              </p>
              <p className="mt-1 font-mono text-[16px] font-semibold text-leaf">
                {cup(manager.balanceCup)}
              </p>
            </div>
          </div>

          {manager.ledger.length === 0 ? (
            <p className="px-5 py-6 text-center text-[12.5px] text-muted">
              Sin movimientos de comisiones.
            </p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {manager.ledger.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-ink">
                      {MANAGER_REASON[row.reason] ?? row.reason}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {dateTimeFmt.format(row.createdAt)}
                      {row.orderCode ? ` · ${row.orderCode}` : ""}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-[12px] font-semibold tabular-nums",
                      row.delta >= 0 ? "text-leaf" : "text-brand",
                    )}
                  >
                    {row.delta >= 0 ? "+" : ""}
                    {cup(row.delta)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {manager.payouts.length > 0 ? (
            <div className="border-t border-line px-5 py-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                Cobros
              </p>
              <ul className="mt-2 space-y-1.5">
                {manager.payouts.map((row) => (
                  <li
                    key={row.id}
                    className="flex items-center justify-between gap-3 text-[11.5px]"
                  >
                    <span className="text-muted">
                      {dateFmt.format(row.createdAt)}
                      {row.method ? ` · ${row.method}` : ""}
                    </span>
                    <span className="font-medium text-ink">
                      {cup(row.amountCup)} ·{" "}
                      {row.status === "approved"
                        ? "aprobado"
                        : row.status === "rejected"
                          ? "rechazado"
                          : "pendiente"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
