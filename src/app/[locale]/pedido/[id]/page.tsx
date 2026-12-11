import { ArrowLeft, Check, Clock, MapPin, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { OrderMapClient } from "@/components/orders/order-map-loader";
import { ProofUpload } from "@/components/orders/proof-upload";
import { RepeatOrderButton } from "@/components/orders/repeat-order-button";
import { TrackingRefresh } from "@/components/orders/tracking-refresh";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { CartLine } from "@/lib/cart";
import { pointsToCents } from "@/lib/loyalty";
import { paymentDetailsForLocale } from "@/lib/payment-details";
import { getOrderById, type OrderView } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { storeWhatsAppNumber, whatsappUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

const FLOW = [
  "pending_payment",
  "payment_review",
  "paid",
  "preparing",
  "on_the_way",
  "delivered",
] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({
    locale: (locale === "en" ? "en" : "es") as Locale,
    namespace: "order",
  });
  const order = await getOrderById(id);

  return {
    title: order ? `${order.code} · MESIRVE` : `${t("notFound")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

function itemDetail(item: OrderView["items"][number], locale: Locale) {
  const packaging = item.packagingNameSnapshot
    ? `${item.packagingNameSnapshot}${
        item.packagingUnits
          ? locale === "es"
            ? ` · ${item.packagingUnits} unidades`
            : ` · ${item.packagingUnits} units`
          : ""
      }`
    : null;

  const modifiers = Array.isArray(item.modifiers)
    ? (item.modifiers as { nameEs?: string; nameEn?: string }[])
    : [];

  const modifierText = modifiers
    .map((modifier) => (locale === "es" ? modifier.nameEs : modifier.nameEn))
    .filter(Boolean)
    .join(" · ");

  if (packaging || modifierText) {
    return [packaging, modifierText].filter(Boolean).join(" · ");
  }

  const selection = Array.isArray(item.comboSelection)
    ? (item.comboSelection as {
        labelEs?: string;
        labelEn?: string;
        options?: { nameEs?: string; nameEn?: string }[];
      }[])
    : [];

  return selection
    .map((slot) => {
      const label = locale === "es" ? slot.labelEs : slot.labelEn;
      const options = (slot.options ?? [])
        .map((option) => (locale === "es" ? option.nameEs : option.nameEn))
        .filter(Boolean)
        .join(", ");
      return `${label}: ${options}`;
    })
    .join(" · ");
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

type RepeatSnapshotOption = {
  id?: string;
  nameEs?: string;
  nameEn?: string;
  priceDeltaCents?: number;
  qty?: number;
};

type RepeatSnapshotSlot = {
  slotId?: string;
  labelEs?: string;
  labelEn?: string;
  regularTotalCents?: number;
  discountCents?: number;
  options?: RepeatSnapshotOption[];
};

function snapshotQty(option: RepeatSnapshotOption) {
  if (typeof option.qty === "number" && option.qty > 0) return option.qty;

  const match = option.nameEs?.match(/^(\d+)\s*×/);
  return match ? Number(match[1]) : 1;
}

function repeatLine(item: OrderView["items"][number]): CartLine | null {
  const snapshot = Array.isArray(item.comboSelection)
    ? (item.comboSelection as RepeatSnapshotSlot[])
    : [];

  const isCustom =
    !item.comboId && snapshot.some((slot) => slot.slotId === "custom");
  const kind = isCustom
    ? "custom_combo"
    : item.comboId
      ? "combo"
      : "product";
  const refId = isCustom ? null : (item.comboId ?? item.productId);
  if (kind !== "custom_combo" && !refId) return null;

  const modifiers = Array.isArray(item.modifiers)
    ? (item.modifiers as {
        id?: string;
        nameEs?: string;
        nameEn?: string;
      }[]).flatMap((modifier) =>
        modifier.id && modifier.nameEs
          ? [
              {
                id: modifier.id,
                name: {
                  es: modifier.nameEs,
                  en: modifier.nameEn ?? modifier.nameEs,
                },
              },
            ]
          : [],
      )
    : undefined;

  const comboSelection = snapshot.flatMap((slot) => {
    if (
      !slot.slotId ||
      slot.slotId === "custom" ||
      slot.slotId === "extras" ||
      slot.slotId === "included"
    ) {
      return [];
    }

    const options = (slot.options ?? []).flatMap((option) =>
      option.id && option.nameEs
        ? [
            {
              id: option.id,
              name: {
                es: option.nameEs,
                en: option.nameEn ?? option.nameEs,
              },
            },
          ]
        : [],
    );

    return [
      {
        slotId: slot.slotId,
        slot: {
          es: slot.labelEs ?? "",
          en: slot.labelEn ?? slot.labelEs ?? "",
        },
        options,
      },
    ];
  });

  function toCartItems(slotId: string) {
    return snapshot
      .filter((slot) => slot.slotId === slotId)
      .flatMap((slot) => slot.options ?? [])
      .flatMap((option) => {
        if (!option.id || !option.nameEs) return [];
        const qty = snapshotQty(option);
        return [
          {
            productId: option.id,
            name: {
              es: option.nameEs.replace(/^\d+\s*×\s*/, ""),
              en: (option.nameEn ?? option.nameEs).replace(/^\d+\s*×\s*/, ""),
            },
            unitCents: Math.max(
              0,
              Math.round((option.priceDeltaCents ?? 0) / Math.max(1, qty)),
            ),
            qty,
          },
        ];
      });
  }

  const comboExtras = toCartItems("extras");
  const customItems = toCartItems("custom");
  const customSlot = snapshot.find((slot) => slot.slotId === "custom");

  const name = {
    es:
      item.comboNameEs ??
      item.productNameEs ??
      item.nameSnapshot,
    en:
      item.comboNameEn ??
      item.productNameEn ??
      item.comboNameEs ??
      item.productNameEs ??
      item.nameSnapshot,
  };

  const key =
    kind === "custom_combo"
      ? `custom:${customItems
          .map((option) => `${option.productId}x${option.qty}`)
          .sort()
          .join("+")}`
      : kind === "combo"
        ? `c:${refId}:${comboSelection
            .map(
              (slot) =>
                `${slot.slotId}:${slot.options
                  .map((option) => option.id)
                  .sort()
                  .join("+")}`,
            )
            .join("|")}${comboExtras.length ? `:e:${comboExtras
            .map((option) => `${option.productId}x${option.qty}`)
            .sort()
            .join("+")}` : ""}`
        : `p:${refId}:${item.variantId ?? ""}:${item.packagingId ?? ""}:${(
            modifiers ?? []
          )
            .map((modifier) => modifier.id)
            .sort()
            .join(",")}`;

  return {
    key,
    kind,
    refId,
    slug: item.comboSlug ?? item.productSlug ?? "",
    variantId: item.variantId,
    packagingId: item.packagingId,
    packagingName: item.packagingNameSnapshot
      ? { es: item.packagingNameSnapshot, en: item.packagingNameSnapshot }
      : undefined,
    packagingUnits: item.packagingUnits,
    name,
    nameSnapshot: item.nameSnapshot,
    modifiers: modifiers?.length ? modifiers : undefined,
    comboSelection: comboSelection.length ? comboSelection : undefined,
    comboExtras: comboExtras.length ? comboExtras : undefined,
    customItems: customItems.length ? customItems : undefined,
    regularCents:
      typeof customSlot?.regularTotalCents === "number"
        ? customSlot.regularTotalCents
        : undefined,
    savingsCents:
      typeof customSlot?.discountCents === "number"
        ? customSlot.discountCents
        : undefined,
    unitCents: item.unitPriceUsdCents,
    qty: item.quantity,
    tint: "from-[#f7d9c4] to-[#eeb892]",
    monogram: initials(item.nameSnapshot),
    imageUrl: item.comboImageUrl ?? item.productImageUrl ?? null,
  };
}

export default async function OrderPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const activeLocale = (locale === "en" ? "en" : "es") as Locale;
  const t = await getTranslations("order");

  const order = await getOrderById(id);
  if (!order) notFound();

  const terminal = order.status === "cancelled" || order.status === "rejected";
  const currentIndex = (FLOW as readonly string[]).indexOf(order.status);

  const badgeClass = terminal
    ? "bg-brand-soft text-brand"
    : order.status === "delivered"
      ? "bg-leaf/10 text-leaf"
      : "bg-brand-soft text-brand";

  const createdAt = new Intl.DateTimeFormat(
    activeLocale === "es" ? "es-ES" : "en-US",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "America/Havana",
    },
  ).format(order.createdAt);

  const slotLabel =
    order.slotDate && order.slotStart && order.slotEnd
      ? `${new Intl.DateTimeFormat(
          activeLocale === "es" ? "es-ES" : "en-US",
          {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          },
        ).format(new Date(`${order.slotDate}T12:00:00Z`))} · ${order.slotStart.slice(0, 5)}–${order.slotEnd.slice(0, 5)}`
      : t("slotAny");

  // El pedido es un registro: los importes se muestran congelados en USD.
  const usdFormatter = new Intl.NumberFormat(
    activeLocale === "es" ? "es-ES" : "en-US",
    { style: "currency", currency: "USD", maximumFractionDigits: 2 },
  );
  const usd = (cents: number) => usdFormatter.format(cents / 100);

  const instructions = order.payment
    ? activeLocale === "es"
      ? order.payment.instructionsEs
      : order.payment.instructionsEn
    : null;

  const accountDetails = order.payment
    ? paymentDetailsForLocale(order.payment.accountData, activeLocale)
    : null;

  const amountLabel = order.payment
    ? new Intl.NumberFormat(activeLocale === "es" ? "es-ES" : "en-US", {
        style: "currency",
        currency: order.payment.currency,
        maximumFractionDigits: 2,
      }).format(Number(order.payment.amount))
    : null;

  const message =
    activeLocale === "es"
      ? `Hola MESIRVE, envío el comprobante del pedido ${order.code}.`
      : `Hi MESIRVE, here is the payment proof for order ${order.code}.`;

  const canUpload =
    Boolean(order.payment?.requiresProof) &&
    order.payment?.status !== "approved" &&
    order.status !== "delivered" &&
    order.status !== "cancelled";

  const showTxHash = order.payment
    ? /crypto|usdt|btc/i.test(order.payment.methodCode)
    : false;

  const repeatLines = order.items
    .map(repeatLine)
    .filter((line): line is CartLine => line !== null);

  return (
    <main className="mx-auto w-full max-w-[1120px] px-4 pb-24 pt-10 sm:px-6 lg:pt-14">
      <TrackingRefresh />

      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
            <span className="size-1.5 rounded-full bg-brand" />
            {t("badge")} {order.code}
          </span>
          <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
            {order.status === "rejected"
              ? t("titleRejected")
              : terminal
                ? t("titleCancelled")
                : t("title")}
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            {order.status === "rejected"
              ? t("subtitleRejected")
              : terminal
                ? t("subtitleCancelled")
                : t("subtitle")}
          </p>
          <p className="mt-3 text-[12px] text-muted">
            {t("createdAt")} · {createdAt}
          </p>
        </div>

        <span
          className={cn(
            "rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider",
            badgeClass,
          )}
        >
          {t(`status.${order.status}`)}
        </span>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.4fr_0.85fr]">
        <div className="space-y-5">
          <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[21px] font-semibold leading-tight tracking-tight text-ink">
                  {t("statusTitle")}
                </h2>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">
                  {t("statusHint")}
                </p>
              </div>
              <Clock className="mt-1 size-5 shrink-0 text-muted" strokeWidth={1.8} />
            </div>

            {terminal ? (
              <p className="mt-4 rounded-xl bg-brand-soft px-4 py-3 text-[13px] leading-relaxed text-ink">
                {order.status === "rejected" ? t("rejectedNote") : t("cancelledNote")}
              </p>
            ) : (
              <ol className="mt-5">
                {FLOW.map((step, index) => {
                  const done = index < currentIndex;
                  const current = index === currentIndex;

                  return (
                    <li key={step} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums",
                            done
                              ? "border-leaf bg-leaf text-cream"
                              : current
                                ? "border-brand bg-brand-soft text-brand"
                                : "border-line bg-surface text-muted",
                          )}
                        >
                          {done ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
                        </span>
                        {index < FLOW.length - 1 ? (
                          <span
                            className={cn(
                              "my-1 h-6 w-px",
                              done ? "bg-leaf/40" : "bg-line",
                            )}
                          />
                        ) : null}
                      </div>

                      <div className="pb-4">
                        <p
                          className={cn(
                            "text-[13px] font-semibold leading-snug",
                            current
                              ? "text-ink"
                              : done
                                ? "text-ink/80"
                                : "text-muted",
                          )}
                        >
                          {t(`status.${step}`)}
                        </p>
                        {current ? (
                          <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                            {t(`stepHint.${step}`)}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-[21px] font-semibold leading-tight tracking-tight text-ink">
              {t("itemsTitle")}
            </h2>

            <ul className="mt-4 divide-y divide-line">
              {order.items.map((item) => {
                const detail = itemDetail(item, activeLocale);

                return (
                  <li key={item.id} className="flex items-start gap-3 py-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-cream text-[11px] font-semibold text-muted">
                      {initials(item.nameSnapshot)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold leading-snug text-ink">
                        {item.quantity} × {item.nameSnapshot}
                      </p>
                      {detail ? (
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                          {detail}
                        </p>
                      ) : null}
                    </div>
                    <span className="text-[13px] font-semibold tabular-nums text-ink">
                      {usd(item.lineTotalUsdCents)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-2 space-y-2 border-t border-line pt-4 text-[13px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">{t("subtotal")}</dt>
                <dd className="tabular-nums text-ink">
                  {usd(order.subtotalUsdCents)}
                </dd>
              </div>
              {order.discountUsdCents > 0 ? (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">
                    {t("discount")}
                    {order.couponCode ? (
                      <span className="ml-1 font-mono text-[11px] text-muted/80">
                        {order.couponCode}
                      </span>
                    ) : null}
                  </dt>
                  <dd className="tabular-nums text-leaf">
                    −{usd(order.discountUsdCents)}
                  </dd>
                </div>
              ) : null}
              {order.welcomeBonusUsdCents > 0 ? (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{t("welcomeBonus")}</dt>
                  <dd className="tabular-nums text-leaf">
                    −{usd(order.welcomeBonusUsdCents)}
                  </dd>
                </div>
              ) : null}
              {order.pointsRedeemed > 0 ? (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">
                    {t("pointsRedeemed", { points: order.pointsRedeemed })}
                  </dt>
                  <dd className="tabular-nums text-leaf">
                    −{usd(pointsToCents(order.pointsRedeemed))}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">{t("shipping")}</dt>
                <dd className="tabular-nums text-ink">
                  {usd(order.deliveryFeeUsdCents)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
                <dt className="text-[13px] font-semibold text-ink">
                  {t("total")}
                </dt>
                <dd className="font-display text-[22px] font-semibold tabular-nums text-ink">
                  {usd(order.totalUsdCents)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-[21px] font-semibold leading-tight tracking-tight text-ink">
              {t("deliveryTitle")}
            </h2>

            <dl className="mt-4 grid gap-3 text-[13px] sm:grid-cols-2">
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                  {t("recipient")}
                </dt>
                <dd className="mt-0.5 text-ink">{order.recipientName}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                  {t("phone")}
                </dt>
                <dd className="mt-0.5 text-ink">{order.recipientPhone}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                  {t("address")}
                </dt>
                <dd className="mt-0.5 text-ink">
                  {order.addressLine}
                  {order.zoneName ? ` · ${order.zoneName}` : ""}
                </dd>
                {order.addressReference ? (
                  <dd className="mt-1 text-[12px] text-muted">
                    {t("reference")}: {order.addressReference}
                  </dd>
                ) : null}
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                  {t("slot")}
                </dt>
                <dd className="mt-0.5 text-ink">{slotLabel}</dd>
              </div>
              {order.notes ? (
                <div className="sm:col-span-2">
                  <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                    {t("notes")}
                  </dt>
                  <dd className="mt-0.5 text-[12.5px] leading-relaxed text-ink">
                    {order.notes}
                  </dd>
                </div>
              ) : null}
            </dl>

            {order.lat !== null && order.lng !== null ? (
              <div className="mt-5">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <MapPin className="size-3.5 text-brand" strokeWidth={2} />
                  {t("mapTitle")}
                </p>
                <OrderMapClient lat={order.lat} lng={order.lng} />
              </div>
            ) : null}
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[19px] font-semibold leading-tight tracking-tight text-ink">
              {t("paymentTitle")}
            </h2>

            {order.payment ? (
              <>
                <p className="mt-3 text-[13px] font-medium text-ink">
                  {activeLocale === "es"
                    ? order.payment.labelEs
                    : order.payment.labelEn}
                </p>

                <div className="mt-3 rounded-xl bg-cream/70 p-3.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                    {t("paymentAmount")}
                  </p>
                  <p className="mt-0.5 text-[22px] font-semibold tabular-nums text-ink">
                    {amountLabel}
                  </p>
                  {order.displayCurrency !== "USD" ? (
                    <p className="mt-1 text-[10.5px] tabular-nums text-muted">
                      {t("rateNote", {
                        rate: new Intl.NumberFormat(
                          activeLocale === "es" ? "es-ES" : "en-US",
                          { maximumFractionDigits: 4 },
                        ).format(Number(order.fxRateUsed)),
                        currency: order.displayCurrency,
                      })}
                    </p>
                  ) : null}
                </div>

                {instructions ? (
                  <div className="mt-4">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                      {t("instructions")}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-[12.5px] leading-relaxed text-ink">
                      {instructions}
                    </p>
                  </div>
                ) : null}

                {accountDetails ? (
                  <div className="mt-4">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                      {t("paymentDetails")}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-[12.5px] leading-relaxed text-ink">
                      {accountDetails}
                    </p>
                  </div>
                ) : null}

                <p className="mt-4 text-[11px] leading-relaxed text-muted">
                  {order.payment.requiresProof
                    ? t("proofNote", { code: order.code })
                    : t("noProofNote")}
                </p>

                {order.payment.status === "proof_received" ? (
                  <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-sky-900">
                    {t("proofReceived")}
                  </p>
                ) : null}

                {order.payment.status === "approved" ? (
                  <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-emerald-900">
                    {t("proofApproved")}
                  </p>
                ) : null}

                {order.payment.status === "rejected" ? (
                  <p className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-red-900">
                    {order.payment.rejectionReason
                      ? t("proofRejected", {
                          reason: order.payment.rejectionReason,
                        })
                      : t("proofReceived")}
                  </p>
                ) : null}

                {canUpload ? (
                  <div className="mt-4 border-t border-line/70 pt-4">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                      {t("proofTitle")}
                    </p>
                    <ProofUpload
                      orderId={order.id}
                      showTxHash={showTxHash}
                      hasProof={Boolean(
                        order.payment.proofUrl || order.payment.txHash,
                      )}
                    />
                  </div>
                ) : null}

                <a
                  href={whatsappUrl(storeWhatsAppNumber(), [message])}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(buttonStyles({ size: "lg" }), "mt-4 w-full")}
                >
                  <MessageCircle className="size-4" strokeWidth={2} />
                  {order.payment.requiresProof
                    ? t("whatsapp")
                    : t("whatsappHelp")}
                </a>
              </>
            ) : (
              <p className="mt-3 text-[12.5px] text-muted">{t("noPayment")}</p>
            )}
          </section>

          {repeatLines.length > 0 ? (
            <RepeatOrderButton lines={repeatLines} />
          ) : null}

          <Link
            href="/"
            className={cn(
              buttonStyles({ variant: "ghost", size: "md" }),
              "w-full",
            )}
          >
            <ArrowLeft className="size-4" />
            {t("backHome")}
          </Link>
        </aside>
      </div>
    </main>
  );
}
