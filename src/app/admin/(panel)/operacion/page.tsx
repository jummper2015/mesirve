import {
  ArrowRight,
  Clock,
  MapPin,
  RefreshCw,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  getAdminCurrencies,
  getAdminFxRates,
  getAdminPaymentMethods,
  getAdminSlots,
  getAdminZones,
  havanaNow,
  slotCanBeOrdered,
} from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Operación" };

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const rateFmt = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 4,
});

function slotLabel(slot: { deliveryDate: string; startTime: string; endTime: string }) {
  return `${dateFmt.format(new Date(`${slot.deliveryDate}T12:00:00Z`))} · ${slot.startTime.slice(0, 5)}–${slot.endTime.slice(0, 5)}`;
}

export default async function AdminOperationPage() {
  await requireAdmin();

  const [currencies, rates, zones, slots, methods] = await Promise.all([
    getAdminCurrencies(),
    getAdminFxRates(),
    getAdminZones(),
    getAdminSlots(),
    getAdminPaymentMethods(),
  ]);

  const now = havanaNow();
  const latestRates = new Map<string, (typeof rates)[number]>();
  for (const rate of rates) {
    if (rate.effectiveOn <= now.date && !latestRates.has(rate.quote)) {
      latestRates.set(rate.quote, rate);
    }
  }

  const quoteCurrencies = currencies.filter(
    (currency) => currency.code !== "USD",
  );
  const missingRates = quoteCurrencies.filter(
    (currency) => !latestRates.has(currency.code),
  );
  const currentRates = quoteCurrencies
    .map((currency) => latestRates.get(currency.code))
    .filter((rate): rate is (typeof rates)[number] => Boolean(rate));
  const activeZones = zones.filter((zone) => zone.isActive);
  const activeMethods = methods.filter((method) => method.isActive);
  const nextSlot = slots.find(
    (slot) =>
      slot.isActive &&
      slot.taken < slot.capacity &&
      slotCanBeOrdered(slot, now),
  );
  const totalSlots = slots.length;

  const cards = [
    {
      href: "/admin/operacion/tarifas",
      icon: RefreshCw,
      title: "Tarifas de cambio",
      description:
        "Actualiza la tasa manual del día para MXN, EUR, BRL y UYU.",
      stat: `${currentRates.length}/${quoteCurrencies.length}`,
      detail:
        missingRates.length > 0
          ? `Faltan tasas: ${missingRates.map((currency) => currency.code).join(", ")}`
          : "Todas las monedas activas tienen tasa.",
    },
    {
      href: "/admin/operacion/zonas",
      icon: MapPin,
      title: "Zonas de entrega",
      description:
        "Municipios de Granma, tarifa de entrega y disponibilidad.",
      stat: `${activeZones.length}/${zones.length}`,
      detail:
        zones.length === 0
          ? "Todavía no hay zonas creadas."
          : `${activeZones.length} activa${activeZones.length === 1 ? "" : "s"} de ${zones.length}.`,
    },
    {
      href: "/admin/operacion/franjas",
      icon: Clock,
      title: "Franjas de entrega",
      description:
        "Horarios, capacidad y cupos disponibles para los próximos días.",
      stat: String(totalSlots),
      detail: nextSlot
        ? `Próxima con cupo: ${slotLabel(nextSlot)}`
        : "No hay franjas activas con cupo.",
    },
    {
      href: "/admin/operacion/pagos",
      icon: Wallet,
      title: "Métodos de pago",
      description:
        "Zelle, SPEI, Pix, SEPA, cripto y efectivo; instrucciones y datos de cobro.",
      stat: `${activeMethods.length}/${methods.length}`,
      detail:
        methods.length === 0
          ? "Todavía no hay métodos creados."
          : `${activeMethods.length} activo${activeMethods.length === 1 ? "" : "s"} de ${methods.length}.`,
    },
  ];

  const alerts = [
    missingRates.length > 0
      ? `Hay monedas sin tasa: ${missingRates.map((currency) => currency.code).join(", ")}.`
      : null,
    activeZones.length === 0 ? "No hay zonas de entrega activas." : null,
    !nextSlot ? "No hay franjas activas con cupo." : null,
    activeMethods.length === 0 ? "No hay métodos de pago activos." : null,
  ].filter(Boolean) as string[];

  return (
    <div>
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
        Backoffice
      </p>
      <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
        Operación
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Los datos que usa el checkout y el seguimiento de pedidos. Cámbialos
        aquí sin tocar código ni SQL.
      </p>

      {alerts.length > 0 ? (
        <div className="mt-6 rounded-card border border-brand/20 bg-brand-soft/60 p-4">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-brand">
            Revisar antes de abrir
          </p>
          <ul className="mt-2 space-y-1 text-[12.5px] leading-relaxed text-ink">
            {alerts.map((alert) => (
              <li key={alert}>· {alert}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-card border border-line bg-surface p-5 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-[0_18px_40px_-30px_rgba(20,17,15,0.45)]"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Icon className="size-4.5" strokeWidth={1.8} />
                </span>
                <span className="font-display text-[24px] font-semibold tabular-nums leading-none text-ink">
                  {card.stat}
                </span>
              </div>

              <h2 className="mt-4 font-display text-[19px] font-semibold leading-tight tracking-tight text-ink">
                {card.title}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                {card.description}
              </p>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-line/70 pt-3">
                <p className="text-[11.5px] leading-relaxed text-muted">
                  {card.detail}
                </p>
                <ArrowRight
                  className="size-4 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink"
                  strokeWidth={1.8}
                />
              </div>
            </Link>
          );
        })}
      </div>

      {currentRates.length > 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[18px] font-semibold leading-tight tracking-tight text-ink">
                Tasas vigentes
              </h2>
              <p className="mt-1 text-[11.5px] text-muted">
                La tienda usa la tasa más reciente con fecha de hoy o anterior.
              </p>
            </div>
            <Link
              href="/admin/operacion/tarifas"
              className="text-[12px] font-medium text-brand hover:text-brand-deep"
            >
              Actualizar tasas
            </Link>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {currentRates.map((rate) => (
              <div
                key={rate.quote}
                className="rounded-xl border border-line bg-cream/40 px-3.5 py-3"
              >
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                  {rate.quote}
                </p>
                <p className="mt-1 font-mono text-[15px] font-medium tabular-nums text-ink">
                  {rateFmt.format(Number(rate.rate))}
                </p>
                <p className="mt-0.5 text-[10.5px] text-muted">
                  desde {rate.effectiveOn}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
