import { Copy, Plus, ShieldOff, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import Link from "next/link";
import { createManagerInvite, demoteManager, promoteManager, revokeManagerInvite } from "@/app/actions/admin-managers";
import { CopyLink } from "@/components/loyalty/copy-link";
import { buttonStyles } from "@/components/ui/button";
import { db } from "@/db";
import { managerInvites } from "@/db/schema";
import { getAdminManagers } from "@/lib/admin-users";
import { requireAdmin } from "@/lib/auth";
import { isManagerInviteExpired } from "@/lib/loyalty-server";
import { localePath, getSiteUrl } from "@/lib/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Gestores" };

const ERROR_MESSAGES: Record<string, string> = {
  days: "La invitación debe durar entre 1 y 30 días.",
  missing: "Escribe el email del cliente.",
  not_found: "No encontramos ese perfil.",
};

const OK_MESSAGES: Record<string, string> = {
  invited: "Invitación creada. Copia el enlace y compártelo.",
  revoked: "Invitación revocada.",
  promoted: "Cliente promovido a gestor.",
  demoted: "Gestor desactivado.",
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

export default async function AdminManagersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const [managers, invites, { ok, error }] = await Promise.all([
    getAdminManagers(),
    db
      .select({
        id: managerInvites.id,
        token: managerInvites.token,
        email: managerInvites.email,
        expiresAt: managerInvites.expiresAt,
        usedAt: managerInvites.usedAt,
        usedBy: managerInvites.usedBy,
        createdAt: managerInvites.createdAt,
      })
      .from(managerInvites)
      .orderBy(desc(managerInvites.createdAt))
      .limit(50),
    searchParams,
  ]);

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
        Equipo
      </p>
      <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Gestores
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Los gestores comparten su enlace, ganan CUP por los pedidos pagados de
        sus referidos y pueden proponer campañas. No pueden comprar. Invítalos con un enlace de un solo
        uso, sin contraseñas temporales.
      </p>

      {error && ERROR_MESSAGES[error] ? (
        <p role="alert" className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand">
          {ERROR_MESSAGES[error]}
        </p>
      ) : null}
      {ok && OK_MESSAGES[ok] ? (
        <p role="status" className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
          {OK_MESSAGES[ok]}
        </p>
      ) : null}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-surface p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <UserPlus className="size-5" strokeWidth={2} />
            </span>
            <div>
              <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
                Invitar gestor
              </h2>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                Genera un enlace único. Si indicas email, solo ese email podrá usarlo.
              </p>
            </div>
          </div>
          <form action={createManagerInvite} className="mt-4 grid gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Email (opcional)
              </span>
              <input
                name="email"
                type="email"
                maxLength={160}
                placeholder="gestor@email.com"
                className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none focus:border-brand/60 focus:bg-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Vigencia en días
              </span>
              <input
                name="days"
                type="number"
                min={1}
                max={30}
                defaultValue={7}
                className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none focus:border-brand/60 focus:bg-surface"
              />
            </label>
            <button type="submit" className={cn(buttonStyles({ size: "md" }), "gap-2")}>
              <Plus className="size-4" strokeWidth={2} />
              Crear invitación
            </button>
          </form>
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
            Promover cliente
          </h2>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Si ya tiene cuenta, conviértelo en gestor por su email.
          </p>
          <form action={promoteManager} className="mt-4 grid gap-3">
            <input
              name="email"
              type="email"
              required
              maxLength={160}
              placeholder="cliente@email.com"
              className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none focus:border-brand/60 focus:bg-surface"
            />
            <button
              type="submit"
              className={cn(buttonStyles({ variant: "outline", size: "md" }), "gap-2")}
            >
              <UserPlus className="size-4" strokeWidth={2} />
              Promover a gestor
            </button>
          </form>
        </section>
      </div>

      <section className="mt-7 rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
          Invitaciones
        </h2>
        {invites.length === 0 ? (
          <p className="mt-3 text-[12.5px] text-muted">Todavía no hay invitaciones.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {invites.map((invite) => {
              const used = Boolean(invite.usedAt);
              const expired = isManagerInviteExpired(invite.expiresAt);
              const link = `${getSiteUrl()}${localePath("es", "/gestores/aceptar")}?token=${invite.token}`;
              return (
                <li key={invite.id} className="rounded-xl border border-line bg-cream/30 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[12.5px] font-medium text-ink">
                        {invite.email ?? "Enlace abierto"}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        {used
                          ? "Usada"
                          : expired
                            ? "Caducada"
                            : `Vence ${invite.expiresAt.toLocaleDateString("es-ES")}`}
                      </p>
                    </div>
                    {!used ? (
                      <form action={revokeManagerInvite}>
                        <input type="hidden" name="id" value={invite.id} />
                        <button
                          type="submit"
                          className="inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-medium text-brand transition-colors hover:bg-brand-soft"
                        >
                          Revocar
                        </button>
                      </form>
                    ) : null}
                  </div>
                  {!used && !expired ? (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        readOnly
                        value={link}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 font-mono text-[10.5px] text-muted"
                      />
                      <CopyLink value={link} label="Copiar" copiedLabel="Copiado" />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-7 overflow-hidden rounded-card border border-line bg-surface">
        <div className="border-b border-line bg-cream/50 px-5 py-3">
          <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
            Gestores activos
          </h2>
        </div>
        {managers.length === 0 ? (
          <p className="px-5 py-8 text-center text-[12.5px] text-muted">
            Aún no hay gestores.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {managers.map((manager) => (
              <li key={manager.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/gestores/${manager.id}`}
                      className="text-[13px] font-medium text-ink hover:text-brand"
                    >
                      {manager.fullName ?? manager.email}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {manager.email}
                    </p>
                    <p className="mt-1 text-[10.5px] text-muted">
                      {manager.referralsCount} referido
                      {manager.referralsCount === 1 ? "" : "s"} ·{" "}
                      {manager.buyerReferrals} con compras ·{" "}
                      {manager.activeReferrals} activos 90 días ·{" "}
                      {usd(manager.spentUsdCents)} vendidos
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono text-[13px] font-semibold tabular-nums text-leaf">
                        {cup(manager.balanceCup)}
                      </p>
                      <p className="text-[10px] text-muted">por cobrar</p>
                    </div>
                    <Link
                      href={`/admin/gestores/${manager.id}`}
                      className="inline-flex h-8 items-center rounded-full border border-line px-3 text-[11.5px] font-medium text-ink transition-colors hover:border-ink/20 hover:bg-cream"
                    >
                      Ver ficha
                    </Link>
                    <form action={demoteManager}>
                      <input type="hidden" name="id" value={manager.id} />
                      <button
                        type="submit"
                        className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11.5px] font-medium text-brand transition-colors hover:bg-brand-soft"
                      >
                        <ShieldOff className="size-3.5" strokeWidth={2} />
                        Desactivar
                      </button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted">
        <Copy className="size-3.5" strokeWidth={1.8} />
        Los enlaces de invitación son secretos. Compártelos solo con la persona invitada.
      </p>
    </div>
  );
}
