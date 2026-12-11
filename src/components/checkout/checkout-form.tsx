"use client";

import { ArrowRight, Loader2, Lock, MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { createOrder } from "@/app/actions/create-order";
import { previewCoupon } from "@/app/actions/preview-coupon";
import { buttonStyles } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { Price } from "@/components/ui/price";
import { Link, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cartLineSummary, useCart } from "@/lib/cart";
import {
  MIN_REDEEM_POINTS,
  maxRedeemablePoints,
  pointsToCents,
  WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS,
  WELCOME_BONUS_USD_CENTS,
} from "@/lib/loyalty";
import type { CheckoutOptions } from "@/lib/queries";
import { cn } from "@/lib/utils";
import type { LatLng } from "./map-picker";

const MapPicker = dynamic(
  () => import("./map-picker").then((mod) => mod.MapPicker),
  {
    ssr: false,
    loading: () => (
      <div className="h-[392px] w-full animate-pulse rounded-2xl border border-line bg-cream/70" />
    ),
  },
);

const DEFAULT_CENTER: LatLng = { lat: 20.3433, lng: -77.9167 };

/** Centros provisionales de los municipios de Granma. */
const ZONE_CENTERS: Record<string, LatLng> = {
  Manzanillo: { lat: 20.3433, lng: -77.9167 },
  Bayamo: { lat: 20.3796, lng: -76.6433 },
  Campechuela: { lat: 20.2578, lng: -77.2792 },
  Jiguaní: { lat: 20.3733, lng: -76.5333 },
  Yara: { lat: 20.2742, lng: -76.9519 },
  Niquero: { lat: 20.0472, lng: -77.5811 },
};

const COUNTRIES = [
  "US",
  "MX",
  "BR",
  "UY",
  "AR",
  "CL",
  "CO",
  "PE",
  "DO",
  "ES",
  "IT",
  "FR",
  "DE",
  "PT",
  "CA",
];

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-brand/60 focus:bg-surface";

function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
        {label}
      </span>
      {children}
      {hint ? <span className="text-[11px] text-muted">{hint}</span> : null}
    </label>
  );
}

function Section({
  step,
  title,
  hint,
  children,
}: {
  step: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold tabular-nums text-brand">
          {step}
        </span>
        <div>
          <h2 className="font-display text-[21px] font-semibold leading-tight tracking-tight text-ink">
            {title}
          </h2>
          {hint ? (
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              {hint}
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function CheckoutForm({
  options,
  pointsBalance,
  welcomeBonusAvailable,
  customer,
}: {
  options: CheckoutOptions;
  pointsBalance: number;
  welcomeBonusAvailable: boolean;
  customer: {
    fullName: string | null;
    email: string;
    phone: string | null;
    countryCode: string | null;
  };
}) {
  const t = useTranslations("checkout");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { lines, ready, count, subtotalCents, clear } = useCart();
  const [pending, startTransition] = useTransition();

  const [zoneId, setZoneId] = useState("");
  const [slotId, setSlotId] = useState("");
  const [methodId, setMethodId] = useState(options.methods[0]?.id ?? "");
  const [pin, setPin] = useState<LatLng | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponPreview, setCouponPreview] = useState<{
    code: string;
    discountCents: number;
    subtotalCents: number;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponPending, startCouponTransition] = useTransition();
  const [usePoints, setUsePoints] = useState(false);

  const { zones, slots, methods, rates } = options;

  const zone = zones.find((item) => item.id === zoneId);
  const method = methods.find((item) => item.id === methodId);
  const center = zone ? (ZONE_CENTERS[zone.name] ?? DEFAULT_CENTER) : DEFAULT_CENTER;

  const feeCents = zone?.feeUsdCents ?? 0;
  // La vista previa solo vale para el subtotal con el que se calculó. Si el
  // carrito cambia, se ignora hasta que el servidor la vuelva a validar.
  const activeCoupon =
    couponPreview?.subtotalCents === subtotalCents ? couponPreview : null;
  const discountCents = activeCoupon?.discountCents ?? 0;
  const welcomeDiscountCents =
    welcomeBonusAvailable &&
    !activeCoupon &&
    subtotalCents >= WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS
      ? Math.min(WELCOME_BONUS_USD_CENTS, subtotalCents)
      : 0;
  const redeemablePoints = maxRedeemablePoints({
    balance: pointsBalance,
    subtotalUsdCents: subtotalCents,
    discountUsdCents: discountCents,
    welcomeBonusUsdCents: welcomeDiscountCents,
  });
  const pointsDiscountCents =
    usePoints && redeemablePoints >= MIN_REDEEM_POINTS
      ? pointsToCents(redeemablePoints)
      : 0;
  const totalCents =
    Math.max(
      0,
      subtotalCents - discountCents - welcomeDiscountCents - pointsDiscountCents,
    ) + feeCents;

  const rate = method
    ? method.currency === "USD"
      ? 1
      : (rates[method.currency] ?? null)
    : null;

  const payable = method && rate ? (totalCents * rate) / 100 : null;

  const regionNames = useMemo(
    () =>
      new Intl.DisplayNames([locale === "es" ? "es" : "en"], {
        type: "region",
      }),
    [locale],
  );

  function handleZoneChange(id: string) {
    setZoneId(id);
    const next = zones.find((item) => item.id === id);
    if (next) setPin(ZONE_CENTERS[next.name] ?? DEFAULT_CENTER);
  }

  function applyCoupon() {
    const code = couponInput.trim();
    if (!code) return;

    startCouponTransition(async () => {
      const result = await previewCoupon({
        code,
        subtotalCents,
      });

      if (!result.ok) {
        setCouponPreview(null);
        setCouponError(t(`errors.${result.error}`));
        return;
      }

      setCouponInput(result.code);
      setCouponPreview({
        code: result.code,
        discountCents: result.discountCents,
        subtotalCents,
      });
      setCouponError(null);
    });
  }

  function removeCoupon() {
    setCouponInput("");
    setCouponPreview(null);
    setCouponError(null);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (lines.length === 0) {
      toast.error(t("errors.empty"));
      return;
    }

    if (!zoneId) {
      toast.error(t("errors.zone"));
      return;
    }

    if (!methodId) {
      toast.error(t("errors.payment"));
      return;
    }

    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "");

    const payload = {
      lines: lines.map((line) => ({
        kind: line.kind,
        refId: line.refId,
        variantId: line.variantId ?? null,
        packagingId: line.packagingId ?? null,
        modifierIds: line.modifiers?.map((modifier) => modifier.id) ?? [],
        comboSlots: (line.comboSelection ?? []).map((selection) => ({
          slotId: selection.slotId,
          optionIds: selection.options.map((option) => option.id),
        })),
        comboExtras: (line.comboExtras ?? []).map((item) => ({
          productId: item.productId,
          qty: item.qty,
        })),
        customItems: (line.customItems ?? []).map((item) => ({
          productId: item.productId,
          qty: item.qty,
        })),
        qty: line.qty,
      })),
      payer: {
        name: value("payerName"),
        email: value("payerEmail"),
        phone: value("payerPhone"),
        country: value("payerCountry"),
      },
      recipient: {
        name: value("recipientName"),
        phone: value("recipientPhone"),
        zoneId,
        addressLine: value("addressLine"),
        reference: value("addressReference"),
        notes: value("recipientNotes"),
      },
      delivery: {
        slotId: slotId || null,
        lat: pin?.lat ?? ZONE_CENTERS[zone?.name ?? ""]?.lat ?? DEFAULT_CENTER.lat,
        lng: pin?.lng ?? ZONE_CENTERS[zone?.name ?? ""]?.lng ?? DEFAULT_CENTER.lng,
      },
      couponCode: activeCoupon?.code,
      useWelcomeBonus: welcomeDiscountCents > 0,
      pointsToRedeem: usePoints ? redeemablePoints : 0,
      paymentMethodId: methodId,
    };

    startTransition(async () => {
      const result = await createOrder(payload);

      if (!result.ok) {
        toast.error(t(`errors.${result.error}`));
        if (result.error === "auth") {
          router.push(`/cuenta?next=${encodeURIComponent("/finalizar")}`);
        }
        return;
      }

      clear();
      router.push(`/pedido/${result.orderId}`);
    });
  }

  if (ready && lines.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-[640px] flex-col items-center px-4 pb-24 pt-16 text-center sm:px-6 sm:pt-24">
        <span className="flex size-14 items-center justify-center rounded-full bg-brand-soft text-brand">
          <MapPin className="size-6" strokeWidth={1.8} />
        </span>
        <h1 className="mt-6 font-display text-[32px] font-semibold leading-tight tracking-tight text-ink sm:text-[38px]">
          {t("emptyTitle")}
        </h1>
        <p className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-muted">
          {t("emptyBody")}
        </p>
        <Link href="/catalogo" className={cn(buttonStyles({ size: "lg" }), "mt-7")}>
          {t("emptyCta")}
          <ArrowRight className="size-4" />
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-24 pt-10 sm:px-6 lg:pt-14">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
          <span className="size-1.5 rounded-full bg-brand" />
          {t("badge")}
        </span>
        <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {t("subtitle")}
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="mt-8 grid items-start gap-8 lg:grid-cols-[1.35fr_0.85fr] lg:gap-10"
      >
        <div className="space-y-5">
          <Section step="01" title={t("step1")} hint={t("step1Hint")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("payerName")} className="sm:col-span-2">
                <input
                  name="payerName"
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                  defaultValue={customer.fullName ?? ""}
                  placeholder={t("payerNamePh")}
                  className={inputClass}
                />
              </Field>

              <Field label={t("payerEmail")} hint={t("payerEmailHint")}>
                <input
                  name="payerEmail"
                  type="email"
                  required
                  maxLength={160}
                  autoComplete="email"
                  defaultValue={customer.email}
                  placeholder={t("payerEmailPh")}
                  className={inputClass}
                />
              </Field>

              <Field label={t("payerPhone")} hint={t("payerPhoneHint")}>
                <input
                  name="payerPhone"
                  type="tel"
                  maxLength={40}
                  autoComplete="tel"
                  defaultValue={customer.phone ?? ""}
                  placeholder={t("payerPhonePh")}
                  className={inputClass}
                />
              </Field>

              <Field label={t("payerCountry")} className="sm:col-span-2">
                <select
                  name="payerCountry"
                  required
                  defaultValue={customer.countryCode ?? ""}
                  className={inputClass}
                >
                  <option value="" disabled>
                    {t("payerCountryPh")}
                  </option>
                  {COUNTRIES.map((code) => (
                    <option key={code} value={code}>
                      {regionNames.of(code) ?? code}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Section>

          <Section step="02" title={t("step2")} hint={t("step2Hint")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("recipientName")}>
                <input
                  name="recipientName"
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="off"
                  placeholder={t("recipientNamePh")}
                  className={inputClass}
                />
              </Field>

              <Field label={t("recipientPhone")} hint={t("recipientPhoneHint")}>
                <input
                  name="recipientPhone"
                  type="tel"
                  required
                  minLength={6}
                  maxLength={40}
                  autoComplete="off"
                  placeholder={t("recipientPhonePh")}
                  className={inputClass}
                />
              </Field>

              <Field label={t("zone")} className="sm:col-span-2">
                <select
                  name="zoneId"
                  required
                  value={zoneId}
                  onChange={(event) => handleZoneChange(event.target.value)}
                  className={inputClass}
                >
                  <option value="" disabled>
                    {t("zonePh")}
                  </option>
                  {zones.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · +${(item.feeUsdCents / 100).toFixed(2)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t("address")} className="sm:col-span-2">
                <input
                  name="addressLine"
                  required
                  minLength={5}
                  maxLength={240}
                  autoComplete="off"
                  placeholder={t("addressPh")}
                  className={inputClass}
                />
              </Field>

              <Field label={t("reference")} className="sm:col-span-2">
                <input
                  name="addressReference"
                  maxLength={240}
                  autoComplete="off"
                  placeholder={t("referencePh")}
                  className={inputClass}
                />
              </Field>

              <Field label={t("notes")} className="sm:col-span-2">
                <textarea
                  name="recipientNotes"
                  rows={3}
                  maxLength={500}
                  placeholder={t("notesPh")}
                  className="w-full resize-none rounded-xl border border-line bg-cream/40 px-3.5 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-brand/60 focus:bg-surface"
                />
              </Field>
            </div>

            <div className="mt-5">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <MapPin className="size-3.5 text-brand" strokeWidth={2} />
                {t("mapTitle")}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                {t("mapHint")}
              </p>
              <div className="mt-3">
                <MapPicker
                  value={pin}
                  center={center}
                  onChange={setPin}
                  labels={{
                    search: t("mapSearch"),
                    adjust: t("mapAdjust"),
                    searching: t("mapSearching"),
                    noResults: t("mapNoResults"),
                  }}
                />
              </div>
            </div>
          </Section>

          <Section step="03" title={t("step3")} hint={t("step3Hint")}>
            <Field label={t("slot")}>
              <select
                value={slotId}
                onChange={(event) => setSlotId(event.target.value)}
                className={inputClass}
              >
                <option value="">{t("slotAny")}</option>
                {slots.map((slot) => {
                  const day = new Intl.DateTimeFormat(
                    locale === "es" ? "es-ES" : "en-US",
                    {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      timeZone: "UTC",
                    },
                  ).format(new Date(`${slot.date}T12:00:00Z`));

                  return (
                    <option key={slot.id} value={slot.id}>
                      {`${day} · ${slot.start.slice(0, 5)}–${slot.end.slice(0, 5)} · ${t("slotLeft", { count: slot.remaining })}`}
                    </option>
                  );
                })}
              </select>
            </Field>
          </Section>

          <Section step="04" title={t("step4")} hint={t("step4Hint")}>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {methods.map((item) => {
                const active = item.id === methodId;

                return (
                  <label
                    key={item.id}
                    className={cn(
                      "cursor-pointer rounded-xl border p-3.5 transition-colors",
                      active
                        ? "border-brand bg-brand-soft/60"
                        : "border-line bg-cream/30 hover:border-ink/20",
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={item.id}
                      checked={active}
                      onChange={() => setMethodId(item.id)}
                      className="sr-only"
                    />
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-[13.5px] font-semibold leading-snug text-ink">
                        {locale === "es" ? item.labelEs : item.labelEn}
                      </span>
                      <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold tracking-wide text-muted ring-1 ring-line">
                        {item.currency}
                      </span>
                    </span>
                    <span className="mt-1 block text-[11px] leading-relaxed text-muted">
                      {item.requiresProof
                        ? t("methodProof")
                        : t("methodNoProof")}
                    </span>
                  </label>
                );
              })}
            </div>
          </Section>
        </div>

        <aside className="h-fit rounded-card border border-line bg-surface p-5 lg:sticky lg:top-24">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[19px] font-semibold text-ink">
              {t("summary")}
            </h2>
            <span className="text-[11px] text-muted">
              {t("items", { count })}
            </span>
          </div>

          <ul className="mt-4 space-y-3 border-t border-line pt-4">
            {lines.map((line) => (
              <li key={line.key} className="flex items-start gap-2.5">
                <DishImage
                  imageUrl={line.imageUrl}
                  alt={line.name[locale]}
                  tint={line.tint}
                  monogram={line.monogram}
                  className="size-9 shrink-0 rounded-lg text-[10px]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-ink">
                    {line.qty} × {line.name[locale]}
                  </p>
                  <p className="truncate text-[11px] text-muted">
                    {cartLineSummary(line, locale) || "\u00A0"}
                  </p>
                </div>
                <Price
                  usdCents={line.unitCents * line.qty}
                  className="text-[12.5px] font-semibold text-ink"
                />
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-line pt-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {t("coupon")}
            </span>

            {activeCoupon ? (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-leaf/10 px-3 py-2.5">
                <span className="text-[12.5px] font-medium text-leaf">
                  {t("couponApplied", { code: activeCoupon.code })}
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="shrink-0 text-[11.5px] font-semibold text-leaf underline-offset-2 hover:underline"
                >
                  {t("couponRemove")}
                </button>
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                <input
                  value={couponInput}
                  onChange={(event) => {
                    setCouponInput(event.target.value.toUpperCase());
                    setCouponError(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      applyCoupon();
                    }
                  }}
                  placeholder={t("couponPh")}
                  autoComplete="off"
                  className={cn(inputClass, "h-10 font-mono uppercase")}
                />
                <button
                  type="button"
                  onClick={applyCoupon}
                  disabled={couponPending || !couponInput.trim()}
                  className={cn(
                    buttonStyles({ variant: "outline", size: "sm" }),
                    "h-10 shrink-0",
                  )}
                >
                  {couponPending ? t("couponApplying") : t("couponApply")}
                </button>
              </div>
            )}

            {couponError ? (
              <p role="alert" className="mt-1.5 text-[11.5px] text-brand">
                {couponError}
              </p>
            ) : (
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                {t("couponHint")}
              </p>
            )}
          </div>

          {welcomeDiscountCents > 0 ? (
            <p className="mt-3 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-leaf">
              {t("welcomeBonusApplied")}
            </p>
          ) : null}
          {welcomeBonusAvailable &&
          !activeCoupon &&
          subtotalCents < WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS ? (
            <p className="mt-3 rounded-xl bg-cream/60 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-muted">
              {t("welcomeBonusMin", {
                min: (WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS / 100).toFixed(2),
              })}
            </p>
          ) : null}

          {pointsBalance >= MIN_REDEEM_POINTS &&
          redeemablePoints >= MIN_REDEEM_POINTS ? (
            <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-cream/30 px-3.5 py-3 transition-colors hover:border-ink/15">
              <input
                type="checkbox"
                checked={usePoints}
                onChange={(event) => setUsePoints(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-brand"
              />
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-ink">
                  {t("pointsUse", { points: redeemablePoints })}
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">
                  {t("pointsBalance", { points: pointsBalance })}
                </span>
              </span>
            </label>
          ) : null}

          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[13px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">{t("subtotal")}</dt>
              <dd className="tabular-nums text-ink">
                <Price usdCents={subtotalCents} />
              </dd>
            </div>
            {activeCoupon ? (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">{t("discount")}</dt>
                <dd className="tabular-nums text-leaf">
                  −<Price usdCents={activeCoupon.discountCents} />
                </dd>
              </div>
            ) : null}
            {welcomeDiscountCents > 0 ? (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">{t("welcomeBonus")}</dt>
                <dd className="tabular-nums text-leaf">
                  −<Price usdCents={welcomeDiscountCents} />
                </dd>
              </div>
            ) : null}
            {pointsDiscountCents > 0 ? (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">{t("pointsDiscount")}</dt>
                <dd className="tabular-nums text-leaf">
                  −<Price usdCents={pointsDiscountCents} />
                </dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">
                {zone ? t("shippingZone", { zone: zone.name }) : t("shipping")}
              </dt>
              <dd className="tabular-nums text-ink">
                {zone ? <Price usdCents={feeCents} /> : t("shippingPending")}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-4">
            <span className="text-[13px] text-muted">{t("total")}</span>
            <Price
              usdCents={totalCents}
              className="font-display text-[26px] font-semibold text-ink"
            />
          </div>

          {method ? (
            <div className="mt-4 rounded-xl bg-cream/70 p-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {t("payable")}
                </span>
                <span className="text-[15px] font-semibold tabular-nums text-ink">
                  {payable === null || !method
                    ? "—"
                    : new Intl.NumberFormat(
                        locale === "es" ? "es-ES" : "en-US",
                        {
                          style: "currency",
                          currency: method.currency,
                          maximumFractionDigits: 2,
                        },
                      ).format(payable)}
                </span>
              </div>
              {method.currency !== "USD" && rate ? (
                <p className="mt-1 text-[10.5px] tabular-nums text-muted">
                  {t("rateNote", {
                    currency: method.currency,
                    rate: new Intl.NumberFormat(
                      locale === "es" ? "es-ES" : "en-US",
                      { maximumFractionDigits: 4 },
                    ).format(rate),
                  })}
                </p>
              ) : null}
            </div>
          ) : null}

          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            {t("summaryNote")}
          </p>

          <button
            type="submit"
            disabled={pending}
            className={cn(buttonStyles({ size: "lg" }), "mt-4 w-full")}
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {t("submitting")}
              </>
            ) : (
              <>
                {t("submit")}
                <ArrowRight className="size-4" />
              </>
            )}
          </button>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
            <Lock className="size-3" strokeWidth={2} />
            {t("secure")}
          </p>
        </aside>
      </form>
    </main>
  );
}
