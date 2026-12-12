import { Search, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ADMIN_USERS_PAGE_SIZE,
  getAdminUsers,
  getAdminUsersSummary,
  readAdminUserFilters,
  type AdminUserActivity,
  type AdminUserRole,
} from "@/lib/admin-users";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Usuarios" };

const ROLE_LABEL: Record<AdminUserRole, string> = {
  all: "Todos",
  customer: "Clientes",
  manager: "Gestores",
  admin: "Admins",
};

const ACTIVITY_LABEL: Record<AdminUserActivity, string> = {
  all: "Todos",
  buyers: "Con compras",
  no_orders: "Sin compras",
  inactive: "Inactivos 90 días",
};

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Havana",
});

function usd(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function roleBadge(row: { isAdmin: boolean; isManager: boolean }) {
  if (row.isAdmin) return { label: "Admin", className: "bg-ink text-cream" };
  if (row.isManager)
    return { label: "Gestor", className: "bg-brand-soft text-brand" };
  return { label: "Cliente", className: "bg-cream text-muted" };
}

function pageHref(
  filters: { query?: string; role?: AdminUserRole; activity?: AdminUserActivity },
  page: number,
) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.role && filters.role !== "all") params.set("rol", filters.role);
  if (filters.activity && filters.activity !== "all")
    params.set("actividad", filters.activity);
  if (page > 1) params.set("pagina", String(page));
  return params.size ? `/admin/usuarios?${params}` : "/admin/usuarios";
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    rol?: string;
    actividad?: string;
    pagina?: string;
  }>;
}) {
  await requireAdmin();

  const params = await searchParams;
  const filters = readAdminUserFilters(params);
  const [{ rows, total, page, pageCount }, summary] = await Promise.all([
    getAdminUsers(filters),
    getAdminUsersSummary(),
  ]);

  const hasFilters =
    Boolean(filters.query) ||
    filters.role !== "all" ||
    filters.activity !== "all";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
            Personas
          </p>
          <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
            Usuarios
          </h1>
          <p className="mt-2 text-[13px] text-muted">
            {summary.total} registrado{summary.total === 1 ? "" : "s"} ·{" "}
            {summary.buyers} con compras · {summary.managers} gestor
            {summary.managers === 1 ? "" : "es"} · {summary.new30} nuevo
            {summary.new30 === 1 ? "" : "s"} en 30 días
          </p>
        </div>
      </div>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Clientes", value: summary.customers },
          { label: "Con referidos", value: summary.withReferrals },
          { label: "Activos 90 días", value: summary.active90 },
          { label: "Admins", value: summary.admins },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-card border border-line bg-surface px-4 py-3.5"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
              {card.label}
            </p>
            <p className="mt-1 font-display text-[24px] font-semibold tabular-nums leading-none text-ink">
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <form
        method="get"
        className="mt-6 flex flex-col gap-2 lg:flex-row lg:items-center"
      >
        <div className="flex h-10 flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3.5">
          <Search className="size-4 shrink-0 text-muted" strokeWidth={1.8} />
          <input
            name="q"
            defaultValue={filters.query ?? ""}
            placeholder="Email, nombre o teléfono"
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/70"
          />
        </div>

        <select
          name="rol"
          defaultValue={filters.role}
          className="h-10 rounded-full border border-line bg-surface px-3.5 text-[13px] text-ink outline-none"
        >
          {(Object.keys(ROLE_LABEL) as AdminUserRole[]).map((role) => (
            <option key={role} value={role}>
              {ROLE_LABEL[role]}
            </option>
          ))}
        </select>

        <select
          name="actividad"
          defaultValue={filters.activity}
          className="h-10 rounded-full border border-line bg-surface px-3.5 text-[13px] text-ink outline-none"
        >
          {(Object.keys(ACTIVITY_LABEL) as AdminUserActivity[]).map(
            (activity) => (
              <option key={activity} value={activity}>
                {ACTIVITY_LABEL[activity]}
              </option>
            ),
          )}
        </select>

        <button
          type="submit"
          className="h-10 rounded-full bg-ink px-5 text-[12.5px] font-semibold text-cream"
        >
          Filtrar
        </button>

        {hasFilters ? (
          <Link
            href="/admin/usuarios"
            className="inline-flex h-10 items-center px-2 text-[12px] font-medium text-muted transition-colors hover:text-ink"
          >
            Limpiar
          </Link>
        ) : null}
      </form>

      {rows.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface px-6 py-16 text-center">
          <UsersRound
            className="mx-auto size-8 text-muted"
            strokeWidth={1.6}
          />
          <p className="mt-3 font-display text-[20px] font-semibold text-ink">
            {hasFilters
              ? "No hay usuarios con esos filtros"
              : "Todavía no hay usuarios registrados"}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            {hasFilters
              ? "Prueba con otro email, rol o actividad."
              : "Cuando alguien cree su cuenta aparecerá aquí."}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 hidden overflow-hidden rounded-card border border-line bg-surface md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3 text-right">Compras</th>
                  <th className="px-4 py-3 text-right">Gasto</th>
                  <th className="px-4 py-3 text-right">Puntos</th>
                  <th className="px-4 py-3 text-right">Referidos</th>
                  <th className="px-4 py-3">Última compra</th>
                  <th className="px-4 py-3">Alta</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const badge = roleBadge(row);
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-line/70 text-[12.5px] last:border-0 hover:bg-cream/40"
                    >
                      <td className="px-4 py-3 align-top">
                        <Link
                          href={`/admin/usuarios/${row.id}`}
                          className="font-medium text-ink hover:text-brand"
                        >
                          {row.fullName ?? row.email}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {row.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span
                          className={cn(
                            "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
                            badge.className,
                          )}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right align-top tabular-nums">
                        {row.paidOrders}
                        {row.ordersCount !== row.paidOrders ? (
                          <span className="block text-[10px] text-muted">
                            {row.ordersCount} total
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right align-top tabular-nums text-ink">
                        {usd(row.spentUsdCents)}
                      </td>
                      <td className="px-4 py-3 text-right align-top tabular-nums font-semibold text-ink">
                        {row.pointsBalance}
                      </td>
                      <td className="px-4 py-3 text-right align-top tabular-nums">
                        {row.referralsCount}
                      </td>
                      <td className="px-4 py-3 align-top text-muted">
                        {row.lastOrderAt
                          ? dateFmt.format(row.lastOrderAt)
                          : "—"}
                      </td>
                      <td className="px-4 py-3 align-top text-muted">
                        {dateFmt.format(row.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-6 space-y-3 md:hidden">
            {rows.map((row) => {
              const badge = roleBadge(row);
              return (
                <Link
                  key={row.id}
                  href={`/admin/usuarios/${row.id}`}
                  className="block rounded-card border border-line bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">
                        {row.fullName ?? row.email}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {row.email}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold",
                        badge.className,
                      )}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line/70 pt-3 text-[11px]">
                    <div>
                      <p className="text-muted">Compras</p>
                      <p className="font-semibold tabular-nums text-ink">
                        {row.paidOrders}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">Puntos</p>
                      <p className="font-semibold tabular-nums text-ink">
                        {row.pointsBalance}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">Referidos</p>
                      <p className="font-semibold tabular-nums text-ink">
                        {row.referralsCount}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[12px] text-muted">
            <p>
              Mostrando {(page - 1) * ADMIN_USERS_PAGE_SIZE + 1}–
              {Math.min(page * ADMIN_USERS_PAGE_SIZE, total)} de {total}
            </p>
            <div className="flex items-center gap-2">
              {page > 1 ? (
                <Link
                  href={pageHref(filters, page - 1)}
                  className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 font-medium text-ink transition-colors hover:border-ink/20"
                >
                  Anterior
                </Link>
              ) : null}
              <span className="px-2 font-medium text-ink">
                {page} / {pageCount}
              </span>
              {page < pageCount ? (
                <Link
                  href={pageHref(filters, page + 1)}
                  className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 font-medium text-ink transition-colors hover:border-ink/20"
                >
                  Siguiente
                </Link>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
