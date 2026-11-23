import { ArrowRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getAdminCounts, getAdminOrders } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import {
  ORDER_STATUS_BADGE,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  type OrderStatus,
} from "@/lib/order-status";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Pedidos" };

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Havana",
});

const dateTimeFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Havana",
});

function usd(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function methodAmount(amount: string | null, currency: string | null) {
  if (!amount || !currency) return null;
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
        ORDER_STATUS_BADGE[status],
      )}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; q?: string }>;
}) {
  await requireAdmin();

  const { estado, q } = await searchParams;
  const [rows, counts] = await Promise.all([
    getAdminOrders({ status: estado, query: q }),
    getAdminCounts(),
  ]);

  const countByStatus = new Map(counts.map((c) => [c.status, c.count]));
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const reviewCount = countByStatus.get("payment_review") ?? 0;
  const activeFilter = estado && ORDER_STATUSES.includes(estado as OrderStatus)
    ? (estado as OrderStatus)
    : null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
            Backoffice
          </p>
          <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
            Pedidos
          </h1>
          <p className="mt-2 text-[13px] text-muted">
            {total} pedido{total === 1 ? "" : "s"} en total
            {reviewCount > 0 ? (
              <>
                {" · "}
                <span className="font-semibold text-sky-800">
                  {reviewCount} en revisión de pago
                </span>
              </>
            ) : null}
          </p>
        </div>

        <form className="flex h-10 w-full items-center gap-2 rounded-full border border-line bg-surface px-3.5 sm:w-[300px]">
          <Search className="size-4 shrink-0 text-muted" strokeWidth={1.8} />
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Código, email o nombre"
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/70"
          />
          {activeFilter ? (
            <input type="hidden" name="estado" value={activeFilter} />
          ) : null}
        </form>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <FilterChip
          href={q ? `/admin/pedidos?q=${encodeURIComponent(q)}` : "/admin/pedidos"}
          active={!activeFilter}
          label="Todos"
          count={total}
        />
        {ORDER_STATUSES.map((status) => {
          const count = countByStatus.get(status) ?? 0;
          if (count === 0 && status !== "payment_review") return null;
          const params = new URLSearchParams();
          params.set("estado", status);
          if (q) params.set("q", q);
          return (
            <FilterChip
              key={status}
              href={`/admin/pedidos?${params.toString()}`}
              active={activeFilter === status}
              label={ORDER_STATUS_LABELS[status]}
              count={count}
            />
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface px-6 py-16 text-center">
          <p className="font-display text-[20px] font-semibold text-ink">
            No hay pedidos aquí
          </p>
          <p className="mt-1 text-[13px] text-muted">
            {q
              ? "Prueba con otro código, email o nombre."
              : "Los pedidos nuevos aparecerán en cuanto entren."}
          </p>
        </div>
      ) : (
        <>
          {/* Tabla en desktop */}
          <div className="mt-6 hidden overflow-hidden rounded-card border border-line bg-surface md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3">Pedido</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Entrega</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Pago</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-line/70 text-[12.5px] last:border-0 hover:bg-cream/40"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <Link
                        href={`/admin/pedidos/${row.id}`}
                        className="font-mono text-[12px] font-semibold text-ink hover:text-brand"
                      >
                        {row.code}
                      </Link>
                      <p className="mt-2 text-[11px] text-muted">
                        {dateTimeFmt.format(row.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-ink">{row.buyerName}</p>
                      <p className="mt-0.5 max-w-[190px] truncate text-[11px] text-muted">
                        {row.buyerEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="text-ink">{row.recipientName}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {row.zoneName ?? "Sin zona"}
                        {row.slotDate
                          ? ` · ${dateFmt.format(new Date(`${row.slotDate}T12:00:00`))}`
                          : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right align-top font-medium text-ink">
                      {usd(row.totalUsdCents)}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <p className="text-ink">
                        {methodAmount(row.amount, row.currency) ?? "—"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {row.currency ?? ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <Link
                        href={`/admin/pedidos/${row.id}`}
                        aria-label={`Ver ${row.code}`}
                        className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-ink/20 hover:text-ink"
                      >
                        <ArrowRight className="size-3.5" strokeWidth={2} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tarjetas en móvil */}
          <div className="mt-6 space-y-3 md:hidden">
            {rows.map((row) => (
              <Link
                key={row.id}
                href={`/admin/pedidos/${row.id}`}
                className="block rounded-card border border-line bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[12px] font-semibold text-ink">
                      {row.code}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      {dateTimeFmt.format(row.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={row.status} />
                </div>
                <div className="mt-3 flex items-end justify-between gap-3 border-t border-line/70 pt-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {row.recipientName}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {row.zoneName ?? "Sin zona"} · {row.buyerName}
                    </p>
                  </div>
                  <p className="shrink-0 text-[13px] font-semibold text-ink">
                    {usd(row.totalUsdCents)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function FilterChip({
  href,
  active,
  label,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-colors",
        active
          ? "border-ink bg-ink text-cream"
          : "border-line bg-surface text-muted hover:border-ink/20 hover:text-ink",
      )}
    >
      {label}
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
          active ? "bg-cream/20 text-cream" : "bg-cream text-muted",
        )}
      >
        {count}
      </span>
    </Link>
  );
}
