import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";
import {
  reviewManagerPayout,
  reviewRedemption,
  reviewWelcomeBonus,
  updateLoyaltySettings,
} from "@/app/actions/admin-points";
import { buttonStyles } from "@/components/ui/button";
import { db } from "@/db";
import {
  managerLedger,
  managerPayouts,
  pointsRedemptions,
  profiles,
  welcomeBonusClaims,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  MIN_REDEEM_POINTS,
  WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS,
  WELCOME_BONUS_USD_CENTS,
} from "@/lib/loyalty";
import { getLoyaltySettings } from "@/lib/loyalty-server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Fidelidad" };

const OK_MESSAGES: Record<string, string> = {
  approved: "Canje aprobado.",
  rejected: "Canje rechazado y puntos devueltos.",
  welcome_approved: "Bono de bienvenida aprobado.",
  welcome_rejected: "Bono de bienvenida rechazado.",
  payout_approved: "Cobro aprobado.",
  payout_rejected: "Cobro rechazado y CUP devueltos al gestor.",
  settings: "Ajustes de fidelidad guardados.",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente",
  approved: "Aprobado",
  rejected: "Rechazado",
  used: "Usado",
  expired: "Vencido",
  cancelled: "Cancelado",
};

function moneyUsd(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export default async function AdminPointsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();

  const [
    requests,
    welcomeClaims,
    payouts,
    balances,
    loyaltySettings,
    { ok, error },
  ] = await Promise.all([
    db
      .select({
        id: pointsRedemptions.id,
        points: pointsRedemptions.points,
        status: pointsRedemptions.status,
        method: pointsRedemptions.method,
        note: pointsRedemptions.note,
        adminNote: pointsRedemptions.adminNote,
        createdAt: pointsRedemptions.createdAt,
        email: profiles.email,
        fullName: profiles.fullName,
      })
      .from(pointsRedemptions)
      .innerJoin(profiles, eq(profiles.id, pointsRedemptions.profileId))
      .orderBy(desc(pointsRedemptions.createdAt))
      .limit(100),
    db
      .select({
        id: welcomeBonusClaims.id,
        status: welcomeBonusClaims.status,
        adminNote: welcomeBonusClaims.adminNote,
        createdAt: welcomeBonusClaims.createdAt,
        expiresAt: welcomeBonusClaims.expiresAt,
        email: profiles.email,
        fullName: profiles.fullName,
      })
      .from(welcomeBonusClaims)
      .innerJoin(profiles, eq(profiles.id, welcomeBonusClaims.profileId))
      .orderBy(desc(welcomeBonusClaims.createdAt))
      .limit(100),
    db
      .select({
        id: managerPayouts.id,
        amountCup: managerPayouts.amountCup,
        status: managerPayouts.status,
        method: managerPayouts.method,
        note: managerPayouts.note,
        adminNote: managerPayouts.adminNote,
        createdAt: managerPayouts.createdAt,
        email: profiles.email,
        fullName: profiles.fullName,
      })
      .from(managerPayouts)
      .innerJoin(profiles, eq(profiles.id, managerPayouts.managerId))
      .orderBy(desc(managerPayouts.createdAt))
      .limit(100),
    db
      .select({
        id: profiles.id,
        email: profiles.email,
        fullName: profiles.fullName,
        balance: sql<number>`coalesce(sum(${managerLedger.delta}), 0)::int`,
      })
      .from(profiles)
      .leftJoin(managerLedger, eq(managerLedger.managerId, profiles.id))
      .where(eq(profiles.isManager, true))
      .groupBy(profiles.id, profiles.email, profiles.fullName)
      .orderBy(desc(sql`coalesce(sum(${managerLedger.delta}), 0)`)),
    getLoyaltySettings(),
    searchParams,
  ]);

  const pendingRedemptions = requests.filter((row) => row.status === "pending");
  const redemptionHistory = requests.filter((row) => row.status !== "pending");
  const pendingWelcome = welcomeClaims.filter((row) => row.status === "pending");
  const welcomeHistory = welcomeClaims.filter((row) => row.status !== "pending");
  const pendingPayouts = payouts.filter((row) => row.status === "pending");
  const payoutHistory = payouts.filter((row) => row.status !== "pending");

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
        Fidelidad
      </p>
      <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Puntos, bonos y comisiones
      </h1>
      <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-muted">
        El cliente gana 1 punto por pedido y 2 desde 100 USD. Cada punto vale 1
        USD y el canje mínimo es {MIN_REDEEM_POINTS}. Las ofertas y el cupón
        suman puntos extra. Los gestores cobran comisiones en CUP por los
        pedidos pagados de sus referidos.
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand"
        >
          No pudimos actualizar la solicitud. Puede que ya estuviera procesada.
        </p>
      ) : null}
      {ok && OK_MESSAGES[ok] ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf"
        >
          {OK_MESSAGES[ok]}
        </p>
      ) : null}

      <section className="mt-6 rounded-card border border-line bg-surface p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
              Reglas de puntos
            </h2>
            <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-muted">
              Puntos planos por pedido entregado, más los extra de ofertas y
              cupón. El bono de bienvenida es de {moneyUsd(WELCOME_BONUS_USD_CENTS)}{" "}
              para la primera compra desde{" "}
              {moneyUsd(WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS)} en productos o
              combos, no cubre el envío y no se acumula con cupones.
            </p>
          </div>
          <form
            action={updateLoyaltySettings}
            className="flex flex-wrap items-end gap-2"
          >
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-muted">
                Máximo de puntos extra por pedido
              </span>
              <input
                name="maxBonusPoints"
                type="number"
                min={0}
                max={100}
                defaultValue={loyaltySettings.maxBonusPoints}
                className="h-9 w-28 rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink outline-none focus:border-brand/60"
              />
            </label>
            <button
              type="submit"
              className={cn(buttonStyles({ size: "sm" }), "h-9")}
            >
              Guardar
            </button>
          </form>
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
            Canjes de puntos pendientes
          </h2>
          {pendingRedemptions.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-muted">
              No hay canjes pendientes.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {pendingRedemptions.map((row) => (
                <li
                  key={row.id}
                  className="rounded-xl border border-line bg-cream/30 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">
                        {row.points} puntos ({moneyUsd(row.points * 100)}) ·{" "}
                        {row.fullName ?? row.email}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {row.email}
                        {row.method ? ` · ${row.method}` : ""}
                      </p>
                      {row.note ? (
                        <p className="mt-1 text-[11.5px] text-muted">
                          {row.note}
                        </p>
                      ) : null}
                    </div>
                    <p className="text-[10.5px] text-muted">
                      {row.createdAt.toLocaleDateString("es-ES")}
                    </p>
                  </div>
                  <form
                    action={reviewRedemption}
                    className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
                  >
                    <input type="hidden" name="redemptionId" value={row.id} />
                    <input
                      name="adminNote"
                      maxLength={500}
                      placeholder="Nota o comprobante de entrega"
                      className="h-9 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[11.5px] text-ink outline-none focus:border-brand/60"
                    />
                    <button
                      type="submit"
                      name="status"
                      value="approved"
                      className={cn(buttonStyles({ size: "sm" }), "h-9 shrink-0")}
                    >
                      Aprobar
                    </button>
                    <button
                      type="submit"
                      name="status"
                      value="rejected"
                      className="inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[11.5px] font-semibold text-brand transition-colors hover:bg-brand-soft"
                    >
                      Rechazar
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
            Saldo de gestores (CUP)
          </h2>
          {balances.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-muted">Aún no hay gestores.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {balances.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div>
                    <p className="text-[12px] font-medium text-ink">
                      {row.fullName ?? row.email}
                    </p>
                    <p className="text-[10.5px] text-muted">{row.email}</p>
                  </div>
                  <span className="font-mono text-[12px] font-semibold tabular-nums text-leaf">
                    {Number(row.balance).toLocaleString("es-CU")} CUP
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[10.5px] leading-relaxed text-muted">
            Comisión: 2.500 CUP por pedido pagado de 40 a 99,99 USD y 5.000 CUP
            desde 100 USD. Sin mínimo de cobro; el pago lo aprueba el admin.
          </p>
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
            Bonos de bienvenida pendientes
          </h2>
          {pendingWelcome.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-muted">
              No hay solicitudes de bono pendientes.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {pendingWelcome.map((row) => (
                <li
                  key={row.id}
                  className="rounded-xl border border-line bg-cream/30 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">
                        {row.fullName ?? row.email}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {row.email}
                      </p>
                    </div>
                    <p className="text-[10.5px] text-muted">
                      {row.createdAt.toLocaleDateString("es-ES")}
                    </p>
                  </div>
                  <form
                    action={reviewWelcomeBonus}
                    className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
                  >
                    <input type="hidden" name="claimId" value={row.id} />
                    <input
                      name="adminNote"
                      maxLength={500}
                      placeholder="Nota para el cliente"
                      className="h-9 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[11.5px] text-ink outline-none focus:border-brand/60"
                    />
                    <button
                      type="submit"
                      name="status"
                      value="approved"
                      className={cn(buttonStyles({ size: "sm" }), "h-9 shrink-0")}
                    >
                      Aprobar
                    </button>
                    <button
                      type="submit"
                      name="status"
                      value="rejected"
                      className="inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[11.5px] font-semibold text-brand transition-colors hover:bg-brand-soft"
                    >
                      Rechazar
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
            Cobros de gestores pendientes
          </h2>
          {pendingPayouts.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-muted">
              No hay cobros pendientes.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {pendingPayouts.map((row) => (
                <li
                  key={row.id}
                  className="rounded-xl border border-line bg-cream/30 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">
                        {row.amountCup.toLocaleString("es-CU")} CUP ·{" "}
                        {row.fullName ?? row.email}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {row.email}
                        {row.method ? ` · ${row.method}` : ""}
                      </p>
                      {row.note ? (
                        <p className="mt-1 text-[11.5px] text-muted">
                          {row.note}
                        </p>
                      ) : null}
                    </div>
                    <p className="text-[10.5px] text-muted">
                      {row.createdAt.toLocaleDateString("es-ES")}
                    </p>
                  </div>
                  <form
                    action={reviewManagerPayout}
                    className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
                  >
                    <input type="hidden" name="payoutId" value={row.id} />
                    <input
                      name="adminNote"
                      maxLength={500}
                      placeholder="Nota o comprobante de pago"
                      className="h-9 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[11.5px] text-ink outline-none focus:border-brand/60"
                    />
                    <button
                      type="submit"
                      name="status"
                      value="approved"
                      className={cn(buttonStyles({ size: "sm" }), "h-9 shrink-0")}
                    >
                      Aprobar
                    </button>
                    <button
                      type="submit"
                      name="status"
                      value="rejected"
                      className="inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[11.5px] font-semibold text-brand transition-colors hover:bg-brand-soft"
                    >
                      Rechazar
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line bg-cream/50 px-5 py-3">
            <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
              Historial de canjes
            </h2>
          </div>
          {redemptionHistory.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">
              Todavía no hay canjes procesados.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {redemptionHistory.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                >
                  <div>
                    <p className="text-[12px] font-medium text-ink">
                      {row.points} puntos · {row.fullName ?? row.email}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {row.createdAt.toLocaleDateString("es-ES")}
                      {row.adminNote ? ` · ${row.adminNote}` : ""}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider",
                      row.status === "approved"
                        ? "bg-leaf/10 text-leaf"
                        : "bg-brand-soft text-brand",
                    )}
                  >
                    {STATUS_LABEL[row.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line bg-cream/50 px-5 py-3">
            <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
              Historial de cobros y bonos
            </h2>
          </div>
          {payoutHistory.length === 0 && welcomeHistory.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">
              Todavía no hay cobros ni bonos procesados.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {payoutHistory.map((row) => (
                <li
                  key={`payout-${row.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                >
                  <div>
                    <p className="text-[12px] font-medium text-ink">
                      {row.amountCup.toLocaleString("es-CU")} CUP ·{" "}
                      {row.fullName ?? row.email}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      Cobro · {row.createdAt.toLocaleDateString("es-ES")}
                      {row.adminNote ? ` · ${row.adminNote}` : ""}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider",
                      row.status === "approved"
                        ? "bg-leaf/10 text-leaf"
                        : "bg-brand-soft text-brand",
                    )}
                  >
                    {STATUS_LABEL[row.status]}
                  </span>
                </li>
              ))}
              {welcomeHistory.map((row) => (
                <li
                  key={`welcome-${row.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                >
                  <div>
                    <p className="text-[12px] font-medium text-ink">
                      Bono de bienvenida · {row.fullName ?? row.email}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {row.createdAt.toLocaleDateString("es-ES")}
                      {row.adminNote ? ` · ${row.adminNote}` : ""}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider",
                      row.status === "approved" || row.status === "used"
                        ? "bg-leaf/10 text-leaf"
                        : "bg-brand-soft text-brand",
                    )}
                  >
                    {STATUS_LABEL[row.status] ?? row.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
