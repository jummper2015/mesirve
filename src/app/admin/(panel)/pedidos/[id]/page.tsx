import {
  ArrowLeft,
  Ban,
  Check,
  ChevronRight,
  Clock,
  FileText,
  Mail,
  MapPin,
  Phone,
  X,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  advanceOrder,
  approvePayment,
  cancelOrder,
  rejectPayment,
} from "@/app/actions/admin-orders";
import { OrderMapClient } from "@/components/orders/order-map-loader";
import { buttonStyles } from "@/components/ui/button";
import { getOrderEvents } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import {
  NEXT_ACTION_LABEL,
  NEXT_STATUS,
  ORDER_STATUS_BADGE,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/order-status";
import { pointsToCents } from "@/lib/loyalty";
import { getOrderById } from "@/lib/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PROOF_BUCKET } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Detalle del pedido" };

const dateTimeFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Havana",
});

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  timeZone: "America/Havana",
});

function usd(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function money(amount: string, currency: string) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

const PAYMENT_BADGE: Record<PaymentStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  proof_received: "bg-sky-100 text-sky-900",
  approved: "bg-emerald-100 text-emerald-900",
  rejected: "bg-red-100 text-red-900",
};

const ERRORS: Record<string, string> = {
  state: "El pedido cambió de estado. Recarga e inténtalo de nuevo.",
  reason: "Escribe un motivo de al menos 3 caracteres.",
};

const CANCELABLE: OrderStatus[] = [
  "pending_payment",
  "payment_review",
  "paid",
  "preparing",
  "on_the_way",
];

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  const { error } = await searchParams;
  const order = await getOrderById(id);

  if (!order) notFound();

  const events = await getOrderEvents(id);

  let proofUrl: string | null = null;
  if (order.payment?.proofUrl) {
    if (/^https?:\/\//i.test(order.payment.proofUrl)) {
      proofUrl = order.payment.proofUrl;
    } else {
      try {
        const supabase = await createSupabaseServerClient();
        const { data } = await supabase.storage
          .from(PROOF_BUCKET)
          .createSignedUrl(order.payment.proofUrl, 60 * 30);
        proofUrl = data?.signedUrl ?? null;
      } catch {
        proofUrl = null;
      }
    }
  }

  const proofPath = order.payment?.proofUrl ?? "";
  const proofIsPdf = /\.pdf($|\?)/i.test(proofPath);
  const nextStatus = NEXT_STATUS[order.status];
  const canReview =
    order.status === "pending_payment" || order.status === "payment_review";
  const canCancel = CANCELABLE.includes(order.status);

  return (
    <div>
      <Link
        href="/admin/pedidos"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Todos los pedidos
      </Link>

      {error && ERRORS[error] ? (
        <p className="mt-4 rounded-xl bg-brand-soft px-4 py-3 text-[12.5px] text-brand">
          {ERRORS[error]}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-[24px] font-semibold tracking-tight text-ink">
              {order.code}
            </h1>
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
                ORDER_STATUS_BADGE[order.status],
              )}
            >
              {ORDER_STATUS_LABELS[order.status]}
            </span>
          </div>
          <p className="mt-2 text-[12px] text-muted">
            Creado el {dateTimeFmt.format(order.createdAt)}
          </p>
        </div>

        <div className="text-right">
          <p className="font-display text-[26px] font-semibold leading-none text-ink">
            {usd(order.totalUsdCents)}
          </p>
          <p className="mt-1.5 text-[11.5px] text-muted">
            {order.payment
              ? `${money(order.payment.amount, order.payment.currency)} · ${order.payment.currency}`
              : "Sin pago"}
          </p>
        </div>
      </div>

      {/* Acciones */}
      <section className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          {canReview ? (
            <>
              <form action={approvePayment}>
                <input type="hidden" name="orderId" value={order.id} />
                <button
                  type="submit"
                  className={cn(buttonStyles({ size: "sm" }), "bg-leaf hover:bg-leaf/90")}
                >
                  <Check className="size-4" strokeWidth={2.4} />
                  Aprobar pago
                </button>
              </form>

              <details className="group">
                <summary
                  className={cn(
                    buttonStyles({ variant: "danger", size: "sm" }),
                    "cursor-pointer list-none",
                  )}
                >
                  <X className="size-4" strokeWidth={2.4} />
                  Rechazar pago
                </summary>
                <form
                  action={rejectPayment}
                  className="mt-3 w-full max-w-md rounded-xl border border-line bg-cream/50 p-3"
                >
                  <input type="hidden" name="orderId" value={order.id} />
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Motivo del rechazo (lo verá el cliente)
                    </span>
                    <textarea
                      name="reason"
                      required
                      minLength={3}
                      maxLength={300}
                      rows={2}
                      placeholder="El comprobante no coincide con el monto."
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none focus:border-brand/60"
                    />
                  </label>
                  <button
                    type="submit"
                    className={cn(buttonStyles({ variant: "danger", size: "sm" }), "mt-2.5")}
                  >
                    Confirmar rechazo
                  </button>
                </form>
              </details>
            </>
          ) : null}

          {nextStatus ? (
            <form action={advanceOrder}>
              <input type="hidden" name="orderId" value={order.id} />
              <button type="submit" className={cn(buttonStyles({ size: "sm" }))}>
                {NEXT_ACTION_LABEL[order.status]}
                <ChevronRight className="size-4" strokeWidth={2.2} />
              </button>
            </form>
          ) : null}

          {canCancel ? (
            <details className="group ml-auto">
              <summary
                className={cn(
                  buttonStyles({ variant: "ghost", size: "sm" }),
                  "cursor-pointer list-none text-muted",
                )}
              >
                <Ban className="size-3.5" strokeWidth={2} />
                Cancelar pedido
              </summary>
              <form
                action={cancelOrder}
                className="mt-3 w-full max-w-md rounded-xl border border-line bg-cream/50 p-3"
              >
                <input type="hidden" name="orderId" value={order.id} />
                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Motivo (opcional)
                  </span>
                  <input
                    name="reason"
                    maxLength={300}
                    placeholder="El cliente pidió cancelar."
                    className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-brand/60"
                  />
                </label>
                <button
                  type="submit"
                  className={cn(buttonStyles({ variant: "danger", size: "sm" }), "mt-2.5")}
                >
                  Confirmar cancelación
                </button>
              </form>
            </details>
          ) : null}
        </div>

        {order.status === "pending_payment" && !order.payment?.proofUrl ? (
          <p className="mt-3 text-[11.5px] text-muted">
            El cliente aún no ha subido comprobante. Puedes aprobar manualmente si
            el pago ya está confirmado (p. ej. efectivo en Cuba).
          </p>
        ) : null}
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {/* Pago */}
          <section className="rounded-card border border-line bg-surface p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
                Pago
              </h2>
              {order.payment ? (
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
                    PAYMENT_BADGE[order.payment.status],
                  )}
                >
                  {PAYMENT_STATUS_LABELS[order.payment.status]}
                </span>
              ) : null}
            </div>

            {order.payment ? (
              <>
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[13.5px] font-medium text-ink">
                    {order.payment.labelEs}
                  </p>
                  <p className="font-display text-[22px] font-semibold text-ink">
                    {money(order.payment.amount, order.payment.currency)}
                  </p>
                </div>
                {order.payment.reference ? (
                  <p className="mt-1 text-[11.5px] text-muted">
                    Referencia declarada:{" "}
                    <span className="font-mono text-ink">
                      {order.payment.reference}
                    </span>
                  </p>
                ) : null}
                {order.payment.txHash ? (
                  <p className="mt-1 break-all text-[11.5px] text-muted">
                    Hash:{" "}
                    <span className="font-mono text-ink">
                      {order.payment.txHash}
                    </span>
                  </p>
                ) : null}
                {order.payment.reviewedAt ? (
                  <p className="mt-1 text-[11.5px] text-muted">
                    Revisado el {dateTimeFmt.format(order.payment.reviewedAt)}
                  </p>
                ) : null}
                {order.payment.rejectionReason ? (
                  <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-900">
                    Motivo del rechazo: {order.payment.rejectionReason}
                  </p>
                ) : null}

                <div className="mt-4 border-t border-line/70 pt-4">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
                    Comprobante
                  </p>
                  {order.payment.proofUrl ? (
                    proofUrl ? (
                      proofIsPdf ? (
                        <a
                          href={proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-2 rounded-xl border border-line bg-cream/50 px-3.5 py-2.5 text-[12.5px] font-medium text-ink transition-colors hover:border-ink/20"
                        >
                          <FileText className="size-4 text-brand" strokeWidth={1.8} />
                          Abrir comprobante PDF
                        </a>
                      ) : (
                        <a
                          href={proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 block overflow-hidden rounded-xl border border-line bg-cream/40"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={proofUrl}
                            alt={`Comprobante de ${order.code}`}
                            className="max-h-[460px] w-full object-contain"
                          />
                        </a>
                      )
                    ) : (
                      <p className="mt-2 text-[12px] text-muted">
                        No se pudo generar el enlace del comprobante.
                      </p>
                    )
                  ) : (
                    <p className="mt-2 text-[12px] text-muted">
                      Sin comprobante subido.
                      {order.payment.txHash ? " Se declaró un hash de transacción." : ""}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <p className="mt-3 text-[12.5px] text-muted">
                Este pedido no tiene un pago asociado.
              </p>
            )}
          </section>

          {/* Artículos */}
          <section className="rounded-card border border-line bg-surface p-4 sm:p-5">
            <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
              Artículos
            </h2>
            <ul className="mt-3 divide-y divide-line/70">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-ink">
                      {item.quantity} × {item.nameSnapshot}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {usd(item.unitPriceUsdCents)} c/u
                    </p>
                  </div>
                  <p className="shrink-0 text-[13px] font-medium text-ink">
                    {usd(item.lineTotalUsdCents)}
                  </p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-line/70 pt-3 text-[12.5px]">
              <div className="flex justify-between text-muted">
                <dt>Subtotal</dt>
                <dd>{usd(order.subtotalUsdCents)}</dd>
              </div>
              {order.discountUsdCents > 0 ? (
                <div className="flex justify-between text-leaf">
                  <dt>
                    Cupón
                    {order.couponCode ? (
                      <span className="ml-1 font-mono text-[10.5px]">
                        {order.couponCode}
                      </span>
                    ) : null}
                  </dt>
                  <dd>−{usd(order.discountUsdCents)}</dd>
                </div>
              ) : null}
              {order.welcomeBonusUsdCents > 0 ? (
                <div className="flex justify-between text-leaf">
                  <dt>Bono de bienvenida</dt>
                  <dd>−{usd(order.welcomeBonusUsdCents)}</dd>
                </div>
              ) : null}
              {order.pointsRedeemed > 0 ? (
                <div className="flex justify-between text-leaf">
                  <dt>Puntos ({order.pointsRedeemed})</dt>
                  <dd>−{usd(pointsToCents(order.pointsRedeemed))}</dd>
                </div>
              ) : null}
              <div className="flex justify-between text-muted">
                <dt>Envío</dt>
                <dd>{usd(order.deliveryFeeUsdCents)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-[14px] font-semibold text-ink">
                <dt>Total</dt>
                <dd>{usd(order.totalUsdCents)}</dd>
              </div>
              <p className="pt-1 text-right text-[10.5px] text-muted">
                Tasa congelada: 1 USD = {order.fxRateUsed} {order.displayCurrency}
              </p>
            </dl>
          </section>

          {/* Entrega + mapa */}
          <section className="rounded-card border border-line bg-surface p-4 sm:p-5">
            <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
              Entrega
            </h2>
            <div className="mt-3 space-y-2.5 text-[12.5px]">
              <p className="flex items-center gap-2 font-medium text-ink">
                <MapPin className="size-4 shrink-0 text-brand" strokeWidth={1.8} />
                {order.recipientName}
              </p>
              <p className="pl-6 text-ink">{order.addressLine}</p>
              {order.addressReference ? (
                <p className="pl-6 text-muted">{order.addressReference}</p>
              ) : null}
              <p className="flex items-center gap-2 pl-0.5 text-muted">
                <Phone className="size-3.5 shrink-0" strokeWidth={1.8} />
                <a
                  href={`tel:${order.recipientPhone}`}
                  className="text-ink underline-offset-2 hover:underline"
                >
                  {order.recipientPhone}
                </a>
              </p>
              <p className="text-muted">
                {order.zoneName ?? "Sin zona"}
                {order.slotDate
                  ? ` · ${dateFmt.format(new Date(`${order.slotDate}T12:00:00`))}`
                  : ""}
                {order.slotStart && order.slotEnd
                  ? ` · ${order.slotStart}–${order.slotEnd}`
                  : ""}
              </p>
              {order.notes ? (
                <p className="rounded-lg bg-cream/70 px-3 py-2 text-muted">
                  Nota: {order.notes}
                </p>
              ) : null}
            </div>

            {order.lat !== null && order.lng !== null ? (
              <div className="mt-4">
                <OrderMapClient lat={order.lat} lng={order.lng} />
                <a
                  href={`https://www.openstreetmap.org/?mlat=${order.lat}&mlon=${order.lng}#map=17/${order.lat}/${order.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-[11.5px] font-medium text-brand hover:underline"
                >
                  Abrir ubicación exacta
                </a>
              </div>
            ) : (
              <p className="mt-3 text-[11.5px] text-muted">
                El cliente no marcó un punto exacto en el mapa.
              </p>
            )}
          </section>
        </div>

        {/* Columna lateral */}
        <div className="space-y-5">
          <section className="rounded-card border border-line bg-surface p-4 sm:p-5">
            <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
              Comprador
            </h2>
            <p className="mt-3 text-[13px] font-medium text-ink">
              {order.buyerName}
            </p>
            {order.buyerCountry ? (
              <p className="mt-0.5 text-[11.5px] text-muted">{order.buyerCountry}</p>
            ) : null}
            <p className="mt-2 flex items-center gap-2 text-[12px] text-muted">
              <Mail className="size-3.5 shrink-0" strokeWidth={1.8} />
              <a
                href={`mailto:${order.buyerEmail}`}
                className="truncate text-ink underline-offset-2 hover:underline"
              >
                {order.buyerEmail}
              </a>
            </p>
            {order.buyerPhone ? (
              <p className="mt-1.5 flex items-center gap-2 text-[12px] text-muted">
                <Phone className="size-3.5 shrink-0" strokeWidth={1.8} />
                <a
                  href={`tel:${order.buyerPhone}`}
                  className="text-ink underline-offset-2 hover:underline"
                >
                  {order.buyerPhone}
                </a>
              </p>
            ) : null}
          </section>

          <section className="rounded-card border border-line bg-surface p-4 sm:p-5">
            <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
              Historial
            </h2>
            {events.length === 0 ? (
              <p className="mt-3 text-[12px] text-muted">Sin eventos.</p>
            ) : (
              <ol className="mt-4 space-y-0">
                {events.map((event, index) => (
                  <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < events.length - 1 ? (
                      <span className="absolute left-[5px] top-3.5 h-full w-px bg-line" />
                    ) : null}
                    <span className="relative mt-1 size-[11px] shrink-0 rounded-full border-2 border-brand bg-surface" />
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-ink">
                        {ORDER_STATUS_LABELS[event.status]}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-muted">
                        <Clock className="size-3" strokeWidth={1.8} />
                        {dateTimeFmt.format(event.createdAt)}
                      </p>
                      {event.note ? (
                        <p className="mt-1 text-[11.5px] text-muted">{event.note}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="rounded-card border border-line bg-cream/60 p-4 text-[11.5px] leading-relaxed text-muted">
            <p>
              El cliente ve este pedido en{" "}
              <span className="font-mono text-ink">/pedido/{order.code}</span>.{" "}
              Cada cambio aquí se refleja en su seguimiento.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
