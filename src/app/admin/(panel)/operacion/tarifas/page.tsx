import type { Metadata } from "next";
import { FxRateForm } from "@/components/admin/fx-rate-form";
import {
  getAdminCurrencies,
  getAdminFxRates,
  havanaToday,
} from "@/lib/admin-operations";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Tarifas de cambio" };

const rateFmt = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 8,
});

const createdAtFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Havana",
});

export default async function AdminFxRatesPage() {
  await requireAdmin();

  const [currencies, rates] = await Promise.all([
    getAdminCurrencies(),
    getAdminFxRates(),
  ]);

  const today = havanaToday();
  const quoteCurrencies = currencies.filter(
    (currency) => currency.code !== "USD",
  );

  const latest = new Map<string, (typeof rates)[number]>();
  for (const rate of rates) {
    if (rate.effectiveOn <= today && !latest.has(rate.quote)) {
      latest.set(rate.quote, rate);
    }
  }

  return (
    <div>
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
        Operación
      </p>
      <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight text-ink">
        Tarifas de cambio
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Los precios se guardan en USD. La tienda convierte con la tasa más
        reciente cuya fecha sea hoy o anterior. USD siempre vale 1.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-line bg-surface px-4 py-4">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
            USD
          </p>
          <p className="mt-1 font-mono text-[20px] font-medium tabular-nums text-ink">
            1,00
          </p>
          <p className="mt-1 text-[11px] text-muted">Moneda base</p>
        </div>

        {quoteCurrencies.map((currency) => {
          const rate = latest.get(currency.code);
          return (
            <div
              key={currency.code}
              className="rounded-card border border-line bg-surface px-4 py-4"
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                {currency.code}
              </p>
              <p className="mt-1 font-mono text-[20px] font-medium tabular-nums text-ink">
                {rate ? rateFmt.format(Number(rate.rate)) : "—"}
              </p>
              <p className="mt-1 text-[11px] text-muted">
                {rate
                  ? `Vigente desde ${rate.effectiveOn}`
                  : "Sin tasa. La tienda no podrá convertir a esta moneda."}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <FxRateForm currencies={currencies} today={today} />
      </div>

      <div className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-[21px] font-semibold leading-tight tracking-tight text-ink">
              Historial reciente
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              Últimos {Math.min(rates.length, 60)} registros. Las tasas no se
              borran: los pedidos conservan la tasa con la que se crearon.
            </p>
          </div>
        </div>

        {rates.length === 0 ? (
          <div className="mt-4 rounded-card border border-line bg-surface px-6 py-12 text-center">
            <p className="font-display text-[19px] font-semibold text-ink">
              Todavía no hay tasas
            </p>
            <p className="mt-1 text-[12.5px] text-muted">
              Guarda la primera para que la tienda pueda mostrar precios en
              otras monedas.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Moneda</th>
                  <th className="px-4 py-3 text-right">1 USD =</th>
                  <th className="px-4 py-3">Origen</th>
                  <th className="px-4 py-3">Registrada</th>
                </tr>
              </thead>
              <tbody>
                {rates.slice(0, 60).map((rate) => {
                  const isLatest = latest.get(rate.quote)?.id === rate.id;
                  return (
                    <tr
                      key={rate.id}
                      className="border-b border-line/70 text-[12.5px] last:border-0 hover:bg-cream/40"
                    >
                      <td className="px-4 py-3 tabular-nums text-ink">
                        {rate.effectiveOn}
                        {isLatest ? (
                          <span className="ml-2 rounded-full bg-leaf/10 px-2 py-0.5 text-[10px] font-semibold text-leaf">
                            Vigente
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {rate.quote}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {rateFmt.format(Number(rate.rate))}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {rate.source === "manual" ? "Manual" : "API"}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {createdAtFmt.format(rate.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
