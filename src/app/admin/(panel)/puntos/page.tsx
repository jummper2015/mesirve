import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";
import { reviewRedemption } from "@/app/actions/admin-points";
import { buttonStyles } from "@/components/ui/button";
import { db } from "@/db";
import { pointsLedger, pointsRedemptions, profiles } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Puntos" };

const OK_MESSAGES: Record<string, string> = {
  approved: "Canje aprobado.",
  rejected: "Canje rechazado y puntos devueltos.",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente",
  approved: "Aprobado",
  rejected: "Rechazado",
};

export default async function AdminPointsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const [requests, balances, { ok, error }] = await Promise.all([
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
        id: profiles.id,
        email: profiles.email,
        fullName: profiles.fullName,
        balance: sql<number>`coalesce(sum(${pointsLedger.delta}), 0)::int`,
      })
      .from(profiles)
      .leftJoin(pointsLedger, eq(pointsLedger.profileId, profiles.id))
      .where(eq(profiles.isManager, true))
      .groupBy(profiles.id, profiles.email, profiles.fullName)
      .orderBy(desc(sql`coalesce(sum(${pointsLedger.delta}), 0)`)),
    searchParams,
  ]);

  const pending = requests.filter((row) => row.status === "pending");
  const history = requests.filter((row) => row.status !== "pending");

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
        Fidelidad
      </p>
      <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Puntos y canjes
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Los clientes canjean puntos al comprar. Los gestores no compran: solicitan
        el canje aquí y el equipo coordina la entrega. Al rechazar, los puntos
        vuelven automáticamente.
      </p>

      {error ? (
        <p role="alert" className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand">
          No pudimos actualizar el canje. Puede que ya estuviera procesado.
        </p>
      ) : null}
      {ok && OK_MESSAGES[ok] ? (
        <p role="status" className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
          {OK_MESSAGES[ok]}
        </p>
      ) : null}

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
            Solicitudes pendientes
          </h2>
          {pending.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-muted">No hay canjes pendientes.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {pending.map((row) => (
                <li key={row.id} className="rounded-xl border border-line bg-cream/30 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">
                        {row.points} puntos · {row.fullName ?? row.email}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {row.email}
                        {row.method ? ` · ${row.method}` : ""}
                      </p>
                      {row.note ? (
                        <p className="mt-1 text-[11.5px] text-muted">{row.note}</p>
                      ) : null}
                    </div>
                    <p className="text-[10.5px] text-muted">
                      {row.createdAt.toLocaleDateString("es-ES")}
                    </p>
                  </div>
                  <form action={reviewRedemption} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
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
            Saldo de gestores
          </h2>
          {balances.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-muted">Aún no hay gestores.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {balances.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-[12px] font-medium text-ink">
                      {row.fullName ?? row.email}
                    </p>
                    <p className="text-[10.5px] text-muted">{row.email}</p>
                  </div>
                  <span className="font-mono text-[12px] font-semibold tabular-nums text-leaf">
                    {Number(row.balance)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
        <div className="border-b border-line bg-cream/50 px-5 py-3">
          <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
            Historial de canjes
          </h2>
        </div>
        {history.length === 0 ? (
          <p className="px-5 py-8 text-center text-[12.5px] text-muted">
            Todavía no hay canjes procesados.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {history.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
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
      </section>
    </div>
  );
}
