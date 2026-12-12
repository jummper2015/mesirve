import { ArrowLeft, ArrowUpRight, Banknote, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyLink } from "@/components/loyalty/copy-link";
import {
  getAdminManagerReferrals,
  getAdminUserDetail,
} from "@/lib/admin-users";
import { requireAdmin } from "@/lib/auth";
import { ensureReferralCode } from "@/lib/loyalty-server";
import { getSiteUrl, localePath } from "@/lib/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Gestor" };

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

const MANAGER_REASON: Record<string, string> = {
  commission: "Comisión",
  commission_reversal: "Reverso de comisión",
  payout_request: "Solicitud de cobro",
  payout_refund: "Devolución de cobro",
  manual_adjustment: "Ajuste manual",
};

const REFERRAL_STATUS: Record<string, string> = {
  pending: "Registrado",
  qualified: "Con compra",
  rewarded: "Con compra",
  cancelled: "Cancelado",
};

function cup(amount: number) {
  return `${new Intl.NumberFormat("es-CU").format(amount)} CUP`;
}

function usd(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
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

export default async function AdminManagerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  const [detail, referralRows] = await Promise.all([
    getAdminUserDetail(id),
    getAdminManagerReferrals(id),
  ]);

  if (!detail || !detail.profile.isManager || !detail.manager) notFound();

  const { profile, manager, tree } = detail;
  const code = await ensureReferralCode(profile.id);
  const referralLink = `${getSiteUrl()}${localePath("es", "/cuenta/registro")}?ref=${encodeURIComponent(code)}`;
  const buyerReferrals = referralRows.filter((row) => row.paidOrders > 0).length;
  const activeReferrals = referralRows.filter((row) => row.active90).length;
  const gmv = referralRows.reduce((sum, row) => sum + row.spentUsdCents, 0);

  return (
    <div>
      <Link
        href="/admin/gestores"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Gestores
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
            {profile.fullName ?? profile.email}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">{profile.email}</p>
          <p className="mt-1 text-[11.5px] text-muted">
            Gestor desde {dateFmt.format(profile.createdAt)}
          </p>
        </div>
        <Link
          href={`/admin/usuarios/${profile.id}`}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:text-brand-deep"
        >
          Ver ficha de usuario
          <ArrowUpRight className="size-3.5" strokeWidth={2} />
        </Link>
      </div>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Referidos directos"
          value={referralRows.length}
          hint={`${buyerReferrals} con compras · ${activeReferrals} activos 90 días`}
        />
        <StatCard
          label="Ventas atribuidas"
          value={usd(gmv)}
          hint={`${tree.length} en el árbol completo`}
        />
        <StatCard
          label="Comisión ganada"
          value={cup(manager.earnedCup)}
          hint={`${manager.commissions} comisión${manager.commissions === 1 ? "" : "es"}`}
        />
        <StatCard
          label="Por cobrar"
          value={cup(manager.balanceCup)}
          hint={`Cobrado ${cup(manager.paidCup)}`}
        />
      </section>

      <section className="mt-6 rounded-card border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[20px] font-semibold tracking-tight text-ink">
              <UsersRound className="size-4.5 text-brand" strokeWidth={1.8} />
              Referidos y comisiones
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              Quién entró con su enlace, cuánto compró y cuánto CUP generó.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <input
              readOnly
              value={referralLink}
              aria-label="Enlace de referido"
              className="h-9 min-w-0 rounded-lg border border-line bg-cream/40 px-2.5 font-mono text-[10.5px] text-muted sm:w-[320px]"
            />
            <CopyLink value={referralLink} label="Copiar" copiedLabel="Copiado" />
          </div>
        </div>

        {referralRows.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line bg-cream/40 px-4 py-6 text-center text-[12.5px] text-muted">
            Todavía no ha traído referidos.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  <th className="px-3 py-2.5">Referido</th>
                  <th className="px-3 py-2.5">Estado</th>
                  <th className="px-3 py-2.5 text-right">Compras</th>
                  <th className="px-3 py-2.5 text-right">Gasto</th>
                  <th className="px-3 py-2.5 text-right">CUP generados</th>
                  <th className="px-3 py-2.5">Última compra</th>
                </tr>
              </thead>
              <tbody>
                {referralRows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-line/70 text-[12px] last:border-0"
                  >
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/admin/usuarios/${row.refereeId}`}
                        className="font-medium text-ink hover:text-brand"
                      >
                        {row.fullName ?? row.email}
                      </Link>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        {row.email} · alta {dateFmt.format(row.createdAt)}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          row.paidOrders > 0
                            ? "bg-leaf/10 text-leaf"
                            : "bg-cream text-muted",
                        )}
                      >
                        {row.paidOrders > 0
                          ? "Con compra"
                          : (REFERRAL_STATUS[row.status] ?? row.status)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {row.paidOrders}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {usd(row.spentUsdCents)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-leaf">
                      {cup(row.commissionCup)}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-muted">
                      {row.lastOrderAt
                        ? dateFmt.format(row.lastOrderAt)
                        : "Sin compras"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="flex items-center gap-2 border-b border-line bg-cream/50 px-5 py-3">
            <Banknote className="size-4 text-brand" strokeWidth={1.8} />
            <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
              Movimientos CUP
            </h2>
          </div>
          {manager.ledger.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">
              Sin movimientos.
            </p>
          ) : (
            <ul className="divide-y divide-line">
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
        </section>

        <section className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line bg-cream/50 px-5 py-3">
            <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
              Cobros solicitados
            </h2>
          </div>
          {manager.payouts.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">
              Sin cobros solicitados.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {manager.payouts.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div>
                    <p className="text-[12px] font-medium text-ink">
                      {cup(row.amountCup)}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {dateTimeFmt.format(row.createdAt)}
                      {row.method ? ` · ${row.method}` : ""}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider",
                      row.status === "approved"
                        ? "bg-leaf/10 text-leaf"
                        : row.status === "rejected"
                          ? "bg-brand-soft text-brand"
                          : "bg-cream text-muted",
                    )}
                  >
                    {row.status === "approved"
                      ? "Aprobado"
                      : row.status === "rejected"
                        ? "Rechazado"
                        : "Pendiente"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-6 rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
          Árbol completo
        </h2>
        <p className="mt-1 text-[12px] text-muted">
          {tree.length} persona{tree.length === 1 ? "" : "s"} hasta 6 niveles.
        </p>
        {tree.length === 0 ? (
          <p className="mt-4 text-[12px] text-muted">Sin referidos todavía.</p>
        ) : (
          <ul className="mt-4 space-y-1.5">
            {tree.map((node) => (
              <li
                key={node.id}
                style={{ marginLeft: `${Math.min(node.depth - 1, 6) * 18}px` }}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-cream/40 px-3 py-2 text-[11.5px]"
              >
                <Link
                  href={`/admin/usuarios/${node.id}`}
                  className="font-medium text-ink hover:text-brand"
                >
                  {node.fullName ?? node.email}
                </Link>
                <span className="text-muted">
                  Nivel {node.depth} · {node.paidOrders} compra
                  {node.paidOrders === 1 ? "" : "s"} ·{" "}
                  {usd(node.spentUsdCents)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
