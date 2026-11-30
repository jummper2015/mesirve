import { ArrowRight, PackageOpen, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { requireCustomer } from "@/lib/auth";
import { ACTIVE_STATUSES, ORDER_STATUS_BADGE } from "@/lib/order-status";
import { getCustomerOrders } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "auth" });
  return {
    title: `${t("ordersTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

const FILTERS = ["all", "active", "delivered", "closed"] as const;
type Filter = (typeof FILTERS)[number];

function isFilter(value: string | undefined): value is Filter {
  return value != null && (FILTERS as readonly string[]).includes(value);
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { estado } = await searchParams;
  const filter: Filter = isFilter(estado) ? estado : "all";
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("auth");
  const statusT = await getTranslations("order");
  const user = await requireCustomer("/pedidos");
  const orders = await getCustomerOrders(user.userId);

  const active = new Set<string>(ACTIVE_STATUSES);
  const filtered = orders.filter((order) => {
    if (filter === "active") return active.has(order.status);
    if (filter === "delivered") return order.status === "delivered";
    if (filter === "closed") {
      return order.status === "cancelled" || order.status === "rejected";
    }
    return true;
  });

  const counts: Record<Filter, number> = {
    all: orders.length,
    active: orders.filter((order) => active.has(order.status)).length,
    delivered: orders.filter((order) => order.status === "delivered").length,
    closed: orders.filter(
      (order) => order.status === "cancelled" || order.status === "rejected",
    ).length,
  };

  const dateFmt = new Intl.DateTimeFormat(locale === "es" ? "es" : "en", {
    dateStyle: "medium",
    timeZone: "America/Havana",
  });

  return (
    <main className="mx-auto w-full max-w-[900px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="size-1.5 rounded-full bg-brand" />
        {t("ordersEyebrow")}
      </span>

      <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
        {t("ordersTitle")}
      </h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
        {t("ordersBody")}
      </p>

      <nav
        aria-label={t("ordersTitle")}
        className="mt-7 flex gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {FILTERS.map((item) => (
          <Link
            key={item}
            href={item === "all" ? "/pedidos" : `/pedidos?estado=${item}`}
            aria-current={filter === item ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-2 text-[12px] font-semibold transition-colors",
              filter === item
                ? "bg-ink text-cream"
                : "text-muted hover:text-ink",
            )}
          >
            {t(item)}
            {counts[item] > 0 ? (
              <span
                className={cn(
                  "ml-1.5 tabular-nums",
                  filter === item ? "text-cream/70" : "text-muted/70",
                )}
              >
                {counts[item]}
              </span>
            ) : null}
          </Link>
        ))}
      </nav>

      {orders.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-card border border-line bg-surface px-6 py-14 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Receipt className="size-6" strokeWidth={1.6} />
          </span>
          <h2 className="mt-5 font-display text-2xl font-semibold tracking-tight text-ink">
            {t("ordersEmpty")}
          </h2>
          <p className="mt-2 max-w-sm text-[13.5px] leading-relaxed text-muted">
            {t("ordersEmptyBody")}
          </p>
          <Link
            href="/catalogo"
            className={cn(buttonStyles({ size: "md" }), "mt-6")}
          >
            {t("ordersCta")}
            <ArrowRight className="size-4" strokeWidth={2} />
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-card border border-line bg-surface px-6 py-14 text-center">
          <PackageOpen className="size-8 text-muted" strokeWidth={1.5} />
          <p className="mt-3 text-[13.5px] text-muted">{t("noOrdersFilter")}</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-3">
          {filtered.map((order) => (
            <Link
              key={order.id}
              href={`/pedido/${order.id}`}
              className="group rounded-card border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-ink/15 hover:shadow-soft sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    {order.code}
                  </p>
                  <p className="mt-1 text-[12.5px] text-muted">
                    {dateFmt.format(order.createdAt)}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider",
                    ORDER_STATUS_BADGE[order.status],
                  )}
                >
                  {statusT(`status.${order.status}`)}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                    {t("recipient")}
                  </p>
                  <p className="mt-1 truncate text-[15px] font-semibold text-ink">
                    {order.recipientName}
                  </p>
                  <p className="mt-1 text-[12px] text-muted">
                    {t("items", { count: order.itemCount })}
                  </p>
                </div>
                <div className="text-right">
                  <Price
                    usdCents={order.totalUsdCents}
                    className="font-display text-[22px] font-semibold text-ink"
                  />
                  <p className="mt-1 flex items-center justify-end gap-1 text-[11.5px] font-semibold text-brand">
                    {t("viewOrder")}
                    <ArrowRight
                      className="size-3.5 transition-transform group-hover:translate-x-0.5"
                      strokeWidth={2}
                    />
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
