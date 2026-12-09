"use server";

import { and, desc, eq, inArray, like, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  comboItems,
  comboSlotOptions,
  comboSlots,
  combos,
  couponRedemptions,
  coupons,
  deliverySlots,
  fxRates,
  modifiers,
  orderEvents,
  orderItems,
  orders,
  paymentMethods,
  payments,
  pointsLedger,
  productModifierGroups,
  productPackaging,
  products,
  productVariants,
  profiles,
  zones,
} from "@/db/schema";
import { getComboSettings } from "@/lib/admin-combos";
import { getCustomerUser } from "@/lib/auth";
import { customComboPricing } from "@/lib/combo-pricing";
import { checkCoupon } from "@/lib/coupons-server";
import { MIN_REDEEM_POINTS, maxRedeemablePoints } from "@/lib/loyalty";
import { getPointsBalance } from "@/lib/loyalty-server";
import { getActiveOfferMap } from "@/lib/queries";
import {
  checkoutSchema,
  type CheckoutLineInput,
} from "@/lib/checkout-schema";

export type CreateOrderResult =
  | { ok: true; orderId: string; code: string }
  | {
      ok: false;
      error:
        | "auth"
        | "invalid"
        | "unavailable"
        | "zone"
        | "slot"
        | "payment"
        | "rate"
        | "coupon"
        | "coupon_min"
        | "points"
        | "manager"
        | "throttle"
        | "server";
    };

class SlotFullError extends Error {}
class CouponUnavailableError extends Error {}

type ModifierSnapshot = {
  id: string;
  nameEs: string;
  nameEn: string;
  priceDeltaCents: number;
};

type ComboSelectionSnapshot = {
  slotId: string;
  labelEs: string;
  labelEn: string;
  options: {
    id: string;
    nameEs: string;
    nameEn: string;
    priceDeltaCents: number;
    qty?: number;
  }[];
  regularTotalCents?: number;
  discountCents?: number;
};

type PricedItem = {
  productId: string | null;
  comboId: string | null;
  offerId: string | null;
  variantId: string | null;
  packagingId: string | null;
  packagingNameSnapshot: string | null;
  packagingUnits: number | null;
  nameSnapshot: string;
  unitPriceUsdCents: number;
  quantity: number;
  lineTotalUsdCents: number;
  pointsMultiplier: number;
  modifiers: ModifierSnapshot[] | null;
  comboSelection: ComboSelectionSnapshot[] | null;
};

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505"
  );
}

/** Recalcula cada línea con precios de la base: nunca se confía en el cliente. */
async function priceLines(
  lines: CheckoutLineInput[],
): Promise<PricedItem[] | null> {
  const productLines = lines.filter((line) => line.kind === "product");
  const comboLines = lines.filter((line) => line.kind === "combo");
  const customLines = lines.filter((line) => line.kind === "custom_combo");

  const productIds = [
    ...new Set([
      ...productLines
        .map((line) => line.refId)
        .filter((id): id is string => Boolean(id)),
      ...comboLines.flatMap((line) =>
        line.comboExtras.map((item) => item.productId),
      ),
      ...customLines.flatMap((line) =>
        line.customItems.map((item) => item.productId),
      ),
    ]),
  ];
  const comboIds = [
    ...new Set(
      comboLines
        .map((line) => line.refId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const [customSettings, activeOffers] = await Promise.all([
    getComboSettings(),
    getActiveOfferMap(),
  ]);
  const variantIds = [
    ...new Set(
      productLines
        .map((line) => line.variantId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const packagingIds = [
    ...new Set(
      productLines
        .map((line) => line.packagingId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const [
    productRows,
    variantRows,
    packagingRows,
    allowedModifierRows,
    comboRows,
  ] = await Promise.all([
      productIds.length
        ? db
            .select({
              id: products.id,
              nameEs: products.nameEs,
              priceUsdCents: products.priceUsdCents,
              isActive: products.isActive,
              isAvailable: products.isAvailable,
            })
            .from(products)
            .where(inArray(products.id, productIds))
        : Promise.resolve([]),

      variantIds.length
        ? db
            .select({
              id: productVariants.id,
              productId: productVariants.productId,
              nameEs: productVariants.nameEs,
              nameEn: productVariants.nameEn,
              priceDeltaCents: productVariants.priceDeltaCents,
            })
            .from(productVariants)
            .where(inArray(productVariants.id, variantIds))
        : Promise.resolve([]),

      packagingIds.length
        ? db
            .select({
              id: productPackaging.id,
              productId: productPackaging.productId,
              kind: productPackaging.kind,
              nameEs: productPackaging.nameEs,
              nameEn: productPackaging.nameEn,
              unitsPerPack: productPackaging.unitsPerPack,
              priceUsdCents: productPackaging.priceUsdCents,
              isActive: productPackaging.isActive,
            })
            .from(productPackaging)
            .where(inArray(productPackaging.id, packagingIds))
        : Promise.resolve([]),

      productIds.length
        ? db
            .select({
              productId: productModifierGroups.productId,
              id: modifiers.id,
              nameEs: modifiers.nameEs,
              nameEn: modifiers.nameEn,
              priceDeltaCents: modifiers.priceDeltaCents,
              isAvailable: modifiers.isAvailable,
            })
            .from(productModifierGroups)
            .innerJoin(modifiers, eq(modifiers.groupId, productModifierGroups.groupId))
            .where(inArray(productModifierGroups.productId, productIds))
        : Promise.resolve([]),

      comboIds.length
        ? db
            .select({
              id: combos.id,
              kind: combos.kind,
              nameEs: combos.nameEs,
              priceUsdCents: combos.priceUsdCents,
              discountBps: combos.discountBps,
              allowExtras: combos.allowExtras,
              maxExtras: combos.maxExtras,
              isActive: combos.isActive,
              isAvailable: combos.isAvailable,
            })
            .from(combos)
            .where(inArray(combos.id, comboIds))
        : Promise.resolve([]),
    ]);

  const comboSlotRows = comboIds.length
    ? await db
        .select({
          id: comboSlots.id,
          comboId: comboSlots.comboId,
          labelEs: comboSlots.labelEs,
          labelEn: comboSlots.labelEn,
          minSelect: comboSlots.minSelect,
          maxSelect: comboSlots.maxSelect,
        })
        .from(comboSlots)
        .where(inArray(comboSlots.comboId, comboIds))
    : [];

  const optionIds = [
    ...new Set(
      comboLines.flatMap((line) =>
        line.comboSlots.flatMap((selection) => selection.optionIds),
      ),
    ),
  ];

  const optionRows = optionIds.length
    ? await db
        .select({
          id: comboSlotOptions.id,
          slotId: comboSlotOptions.slotId,
          priceDeltaCents: comboSlotOptions.priceDeltaCents,
          productNameEs: products.nameEs,
          productNameEn: products.nameEn,
          productAvailable: products.isAvailable,
          variantNameEs: productVariants.nameEs,
          variantNameEn: productVariants.nameEn,
        })
        .from(comboSlotOptions)
        .innerJoin(products, eq(products.id, comboSlotOptions.productId))
        .leftJoin(
          productVariants,
          eq(productVariants.id, comboSlotOptions.variantId),
        )
        .where(inArray(comboSlotOptions.id, optionIds))
    : [];

  const houseComboIds = comboRows
    .filter((combo) => combo.kind === "house")
    .map((combo) => combo.id);

  const comboItemRows = houseComboIds.length
    ? await db
        .select({
          comboId: comboItems.comboId,
          productId: comboItems.productId,
          quantity: comboItems.quantity,
          nameEs: products.nameEs,
          nameEn: products.nameEn,
          priceUsdCents: products.priceUsdCents,
          isAvailable: products.isAvailable,
        })
        .from(comboItems)
        .innerJoin(products, eq(products.id, comboItems.productId))
        .where(inArray(comboItems.comboId, houseComboIds))
    : [];

  const productMap = new Map(productRows.map((row) => [row.id, row]));
  const variantMap = new Map(variantRows.map((row) => [row.id, row]));
  const packagingMap = new Map(packagingRows.map((row) => [row.id, row]));
  const comboMap = new Map(comboRows.map((row) => [row.id, row]));
  const optionMap = new Map(optionRows.map((row) => [row.id, row]));

  const allowedModifiers = new Map<string, Map<string, ModifierSnapshot>>();
  for (const row of allowedModifierRows) {
    const bucket = allowedModifiers.get(row.productId) ?? new Map();
    if (row.isAvailable) {
      bucket.set(row.id, {
        id: row.id,
        nameEs: row.nameEs,
        nameEn: row.nameEn,
        priceDeltaCents: row.priceDeltaCents,
      });
    }
    allowedModifiers.set(row.productId, bucket);
  }

  const priced: PricedItem[] = [];

  for (const line of lines) {
    if (line.kind === "product") {
      if (!line.refId) return null;
      const product = productMap.get(line.refId);
      if (!product || !product.isActive || !product.isAvailable) return null;

      const activeOffer = activeOffers.get(product.id);
      let unitPrice = activeOffer?.priceCents ?? product.priceUsdCents;
      let appliedOfferId = activeOffer?.offerId ?? null;
      let pointsMultiplier = activeOffer?.pointsMultiplier ?? 1;
      let snapshotName = product.nameEs;
      let packagingId: string | null = null;
      let packagingNameSnapshot: string | null = null;
      let packagingUnits: number | null = null;

      if (line.packagingId) {
        const packaging = packagingMap.get(line.packagingId);
        if (
          !packaging ||
          packaging.productId !== product.id ||
          !packaging.isActive
        ) {
          return null;
        }

        unitPrice = packaging.priceUsdCents;
        appliedOfferId = null;
        pointsMultiplier = 1;
        snapshotName += ` · ${packaging.nameEs}`;
        packagingId = packaging.id;
        packagingNameSnapshot = packaging.nameEs;
        packagingUnits = packaging.unitsPerPack;
      }

      if (line.variantId) {
        const variant = variantMap.get(line.variantId);
        if (!variant || variant.productId !== product.id) return null;
        unitPrice += variant.priceDeltaCents;
        snapshotName += ` · ${variant.nameEs}`;
      }

      const allowed = allowedModifiers.get(product.id) ?? new Map();
      const chosen = new Map<string, ModifierSnapshot>();
      for (const modifierId of line.modifierIds) {
        const modifier = allowed.get(modifierId);
        if (!modifier || chosen.has(modifierId)) return null;
        chosen.set(modifierId, modifier);
        unitPrice += modifier.priceDeltaCents;
      }

      if (unitPrice < 0) return null;

      const modifiersSnapshot = [...chosen.values()];

      priced.push({
        productId: product.id,
        comboId: null,
        offerId: appliedOfferId,
        variantId: line.variantId ?? null,
        packagingId,
        packagingNameSnapshot,
        packagingUnits,
        nameSnapshot: snapshotName,
        unitPriceUsdCents: unitPrice,
        quantity: line.qty,
        lineTotalUsdCents: unitPrice * line.qty,
        pointsMultiplier,
        modifiers: modifiersSnapshot.length ? modifiersSnapshot : null,
        comboSelection: null,
      });
      continue;
    }

    if (line.kind === "custom_combo") {
      const quantities = new Map<string, number>();
      for (const item of line.customItems) {
        quantities.set(
          item.productId,
          (quantities.get(item.productId) ?? 0) + item.qty,
        );
      }

      const totalUnits = [...quantities.values()].reduce(
        (sum, qty) => sum + qty,
        0,
      );
      if (
        quantities.size < customSettings.customMinProducts ||
        totalUnits > customSettings.customMaxProducts
      ) {
        return null;
      }

      const options: ComboSelectionSnapshot["options"] = [];
      const pricingItems: { priceUsdCents: number; qty: number }[] = [];
      let pointsMultiplier = 1;

      for (const [productId, qty] of quantities) {
        const product = productMap.get(productId);
        if (!product || !product.isActive || !product.isAvailable) return null;
        if (qty < 1 || qty > 20) return null;

        const activeOffer = activeOffers.get(product.id);
        const unitPrice = activeOffer?.priceCents ?? product.priceUsdCents;
        pointsMultiplier = Math.max(
          pointsMultiplier,
          activeOffer?.pointsMultiplier ?? 1,
        );

        pricingItems.push({ priceUsdCents: unitPrice, qty });
        options.push({
          id: product.id,
          nameEs: `${qty} × ${product.nameEs}`,
          nameEn: `${qty} × ${product.nameEs}`,
          priceDeltaCents: unitPrice * qty,
          qty,
        });
      }

      const pricing = customComboPricing(
        pricingItems,
        customSettings.customDiscountBps,
      );
      if (pricing.totalCents < 1) return null;

      priced.push({
        productId: null,
        comboId: null,
        offerId: null,
        variantId: null,
        packagingId: null,
        packagingNameSnapshot: null,
        packagingUnits: null,
        nameSnapshot: "Combo personalizado",
        unitPriceUsdCents: pricing.totalCents,
        quantity: line.qty,
        lineTotalUsdCents: pricing.totalCents * line.qty,
        pointsMultiplier,
        modifiers: null,
        comboSelection: [
          {
            slotId: "custom",
            labelEs: "Productos",
            labelEn: "Products",
            options,
            regularTotalCents: pricing.regularCents,
            discountCents: pricing.discountCents,
          },
        ],
      });
      continue;
    }

    if (!line.refId) return null;
    const combo = comboMap.get(line.refId);
    if (!combo || !combo.isActive || !combo.isAvailable) return null;

    let unitPrice = combo.priceUsdCents;
    let pointsMultiplier = 1;
    const selectionSnapshot: ComboSelectionSnapshot[] = [];

    if (combo.kind === "builder") {
      const slots = comboSlotRows.filter((slot) => slot.comboId === combo.id);
      if (slots.length === 0) return null;

      const bySlot = new Map(
        line.comboSlots.map((selection) => [selection.slotId, selection]),
      );

      for (const slotId of bySlot.keys()) {
        if (!slots.some((slot) => slot.id === slotId)) return null;
      }

      const usedOptions = new Set<string>();

      for (const slot of slots) {
        const selection = bySlot.get(slot.id);
        const count = selection?.optionIds.length ?? 0;

        if (count < slot.minSelect || count > slot.maxSelect) return null;

        if (count === 0) continue;

        const options: ComboSelectionSnapshot["options"] = [];

        for (const optionId of selection!.optionIds) {
          if (usedOptions.has(optionId)) return null;
          usedOptions.add(optionId);

          const option = optionMap.get(optionId);
          if (!option || option.slotId !== slot.id || !option.productAvailable) {
            return null;
          }

          unitPrice += option.priceDeltaCents;
          options.push({
            id: option.id,
            nameEs: option.variantNameEs
              ? `${option.productNameEs} · ${option.variantNameEs}`
              : option.productNameEs,
            nameEn: option.variantNameEn
              ? `${option.productNameEn} · ${option.variantNameEn}`
              : option.productNameEn,
            priceDeltaCents: option.priceDeltaCents,
          });
        }

        selectionSnapshot.push({
          slotId: slot.id,
          labelEs: slot.labelEs,
          labelEn: slot.labelEn,
          options,
        });
      }

      if (combo.discountBps > 0) {
        unitPrice = Math.round(
          (unitPrice * (10_000 - combo.discountBps)) / 10_000,
        );
      }
    } else {
      const included = comboItemRows.filter(
        (item) => item.comboId === combo.id,
      );
      if (included.length > 0) {
        selectionSnapshot.push({
          slotId: "included",
          labelEs: "Incluye",
          labelEn: "Includes",
          options: included.map((item) => ({
            id: item.productId,
            nameEs: `${item.quantity} × ${item.nameEs}`,
            nameEn: `${item.quantity} × ${item.nameEn}`,
            priceDeltaCents: 0,
            qty: item.quantity,
          })),
        });
      }
    }

    if (line.comboExtras.length > 0) {
      if (!combo.allowExtras) return null;

      const totalExtraUnits = line.comboExtras.reduce(
        (sum, item) => sum + item.qty,
        0,
      );
      if (totalExtraUnits > combo.maxExtras) return null;

      const options: ComboSelectionSnapshot["options"] = [];
      for (const extra of line.comboExtras) {
        const product = productMap.get(extra.productId);
        if (!product || !product.isActive || !product.isAvailable) return null;
        if (extra.qty < 1 || extra.qty > 20) return null;

        const activeOffer = activeOffers.get(product.id);
        const extraUnitPrice =
          activeOffer?.priceCents ?? product.priceUsdCents;
        pointsMultiplier = Math.max(
          pointsMultiplier,
          activeOffer?.pointsMultiplier ?? 1,
        );

        unitPrice += extraUnitPrice * extra.qty;
        options.push({
          id: product.id,
          nameEs: `${extra.qty} × ${product.nameEs}`,
          nameEn: `${extra.qty} × ${product.nameEs}`,
          priceDeltaCents: extraUnitPrice * extra.qty,
          qty: extra.qty,
        });
      }

      selectionSnapshot.push({
        slotId: "extras",
        labelEs: "Extras",
        labelEn: "Extras",
        options,
      });
    }

    if (unitPrice < 1) return null;

    priced.push({
      productId: null,
      comboId: combo.id,
      offerId: null,
      variantId: null,
      packagingId: null,
      packagingNameSnapshot: null,
      packagingUnits: null,
      nameSnapshot: combo.nameEs,
      unitPriceUsdCents: unitPrice,
      quantity: line.qty,
      lineTotalUsdCents: unitPrice * line.qty,
      pointsMultiplier,
      modifiers: null,
      comboSelection: selectionSnapshot.length ? selectionSnapshot : null,
    });
  }

  if (priced.length === 0) return null;

  return priced;
}

export async function createOrder(raw: unknown): Promise<CreateOrderResult> {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const input = parsed.data;
  const customer = await getCustomerUser();

  if (!customer) return { ok: false, error: "auth" };
  if (customer.profile.isManager) return { ok: false, error: "manager" };

  try {
    // Freno anti-spam: un mismo cliente no puede inundar la cola de pedidos.
    const [recentOrders] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(
        and(
          eq(orders.profileId, customer.userId),
          notInArray(orders.status, ["cancelled", "rejected"]),
          sql`${orders.createdAt} >= now() - interval '10 minutes'`,
        ),
      );

    if (Number(recentOrders?.count ?? 0) >= 5) {
      return { ok: false, error: "throttle" };
    }

    const priced = await priceLines(input.lines);
    if (!priced) return { ok: false, error: "unavailable" };

    const [zone] = await db
      .select({
        id: zones.id,
        feeUsdCents: zones.feeUsdCents,
        isActive: zones.isActive,
      })
      .from(zones)
      .where(eq(zones.id, input.recipient.zoneId))
      .limit(1);

    if (!zone || !zone.isActive) return { ok: false, error: "zone" };

    const [slot] = input.delivery.slotId
      ? await db
          .select({
            id: deliverySlots.id,
            capacity: deliverySlots.capacity,
            isActive: deliverySlots.isActive,
          })
          .from(deliverySlots)
          .where(eq(deliverySlots.id, input.delivery.slotId))
          .limit(1)
      : [undefined];

    if (input.delivery.slotId && (!slot || !slot.isActive)) {
      return { ok: false, error: "slot" };
    }

    const [method] = await db
      .select({
        id: paymentMethods.id,
        currency: paymentMethods.currency,
        isActive: paymentMethods.isActive,
      })
      .from(paymentMethods)
      .where(eq(paymentMethods.id, input.paymentMethodId))
      .limit(1);

    if (!method || !method.isActive) return { ok: false, error: "payment" };

    let rate = 1;
    if (method.currency !== "USD") {
      const [rateRow] = await db
        .select({ rate: fxRates.rate })
        .from(fxRates)
        .where(eq(fxRates.quote, method.currency))
        .orderBy(desc(fxRates.effectiveOn))
        .limit(1);

      if (!rateRow) return { ok: false, error: "rate" };
      rate = Number(rateRow.rate);
    }

    if (!Number.isFinite(rate) || rate <= 0) {
      return { ok: false, error: "rate" };
    }

    const subtotal = priced.reduce(
      (sum, item) => sum + item.lineTotalUsdCents,
      0,
    );
    const deliveryFee = zone.feeUsdCents;

    const couponCheck = input.couponCode
      ? await checkCoupon(input.couponCode, customer.userId, subtotal)
      : null;

    if (couponCheck && !couponCheck.ok) {
      return { ok: false, error: couponCheck.error };
    }

    const discount = couponCheck?.ok ? couponCheck.discountCents : 0;
    const requestedPoints = input.pointsToRedeem ?? 0;

    if (requestedPoints > 0 && requestedPoints < MIN_REDEEM_POINTS) {
      return { ok: false, error: "points" };
    }

    const pointsMultiplier = Math.max(
      1,
      ...priced.map((item) => item.pointsMultiplier),
    );

    const year = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Havana",
      year: "numeric",
    }).format(new Date());

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const created = await db.transaction(async (tx) => {
          if (slot) {
            const [taken] = await tx
              .select({ count: sql<number>`count(*)::int` })
              .from(orders)
              .where(
                and(
                  eq(orders.slotId, slot.id),
                  notInArray(orders.status, ["cancelled", "rejected"]),
                ),
              );

            if (Number(taken?.count ?? 0) >= slot.capacity) {
              throw new SlotFullError();
            }
          }

          if (couponCheck?.ok) {
            const [lockedCoupon] = await tx
              .select({
                maxUses: coupons.maxUses,
                usedCount: coupons.usedCount,
                maxUsesPerProfile: coupons.maxUsesPerProfile,
              })
              .from(coupons)
              .where(eq(coupons.id, couponCheck.coupon.id))
              .for("update");

            if (
              !lockedCoupon ||
              (lockedCoupon.maxUses != null &&
                lockedCoupon.usedCount >= lockedCoupon.maxUses)
            ) {
              throw new CouponUnavailableError();
            }

            const [profileUses] = await tx
              .select({ value: sql<number>`count(*)::int` })
              .from(couponRedemptions)
              .where(
                and(
                  eq(couponRedemptions.couponId, couponCheck.coupon.id),
                  eq(couponRedemptions.profileId, customer.userId),
                ),
              );

            if (
              Number(profileUses?.value ?? 0) >=
              lockedCoupon.maxUsesPerProfile
            ) {
              throw new CouponUnavailableError();
            }
          }

          // Bloquea el perfil para que dos pedidos simultáneos no gasten los
          // mismos puntos dos veces.
          await tx
            .select({ id: profiles.id })
            .from(profiles)
            .where(eq(profiles.id, customer.userId))
            .for("update");

          const pointsBalance = await getPointsBalance(customer.userId, tx);
          const redeemable = maxRedeemablePoints({
            balance: pointsBalance,
            subtotalUsdCents: subtotal,
            discountUsdCents: discount,
          });
          const pointsToApply =
            requestedPoints >= MIN_REDEEM_POINTS &&
            redeemable >= MIN_REDEEM_POINTS
              ? Math.min(requestedPoints, redeemable)
              : 0;
          const total =
            Math.max(0, subtotal - discount - pointsToApply) + deliveryFee;

          const prefix = `MS-${year}-`;
          const [counter] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(orders)
            .where(like(orders.code, `${prefix}%`));

          const code = `${prefix}${String(Number(counter?.count ?? 0) + 1).padStart(6, "0")}`;

          const [order] = await tx
            .insert(orders)
            .values({
              code,
              profileId: customer.userId,
              buyerName: input.payer.name,
              buyerEmail: input.payer.email,
              buyerPhone: input.payer.phone || null,
              buyerCountry: input.payer.country,
              recipientName: input.recipient.name,
              recipientPhone: input.recipient.phone,
              zoneId: zone.id,
              addressLine: input.recipient.addressLine,
              addressReference: input.recipient.reference || null,
              deliveryLat:
                input.delivery.lat != null
                  ? input.delivery.lat.toFixed(6)
                  : null,
              deliveryLng:
                input.delivery.lng != null
                  ? input.delivery.lng.toFixed(6)
                  : null,
              slotId: slot?.id ?? null,
              notes: input.recipient.notes || null,
              subtotalUsdCents: subtotal,
              deliveryFeeUsdCents: deliveryFee,
              discountUsdCents: discount,
              couponId: couponCheck?.ok ? couponCheck.coupon.id : null,
              couponCode: couponCheck?.ok ? couponCheck.coupon.code : null,
              pointsRedeemed: pointsToApply,
              totalUsdCents: total,
              pointsMultiplier,
              displayCurrency: method.currency,
              fxRateUsed: rate.toFixed(8),
            })
            .returning({ id: orders.id, code: orders.code });

          await tx.insert(orderItems).values(
            priced.map((item) => ({
              orderId: order.id,
              productId: item.productId,
              comboId: item.comboId,
              offerId: item.offerId,
              variantId: item.variantId,
              packagingId: item.packagingId,
              packagingNameSnapshot: item.packagingNameSnapshot,
              packagingUnits: item.packagingUnits,
              nameSnapshot: item.nameSnapshot,
              unitPriceUsdCents: item.unitPriceUsdCents,
              quantity: item.quantity,
              lineTotalUsdCents: item.lineTotalUsdCents,
              pointsMultiplier: item.pointsMultiplier,
              modifiers: item.modifiers,
              comboSelection: item.comboSelection,
            })),
          );

          if (pointsToApply > 0) {
            await tx.insert(pointsLedger).values({
              profileId: customer.userId,
              orderId: order.id,
              delta: -pointsToApply,
              reason: "order_redeemed",
            });
          }

          if (couponCheck?.ok) {
            await tx.insert(couponRedemptions).values({
              couponId: couponCheck.coupon.id,
              profileId: customer.userId,
              orderId: order.id,
              discountUsdCents: discount,
            });

            await tx
              .update(coupons)
              .set({ usedCount: sql`${coupons.usedCount} + 1` })
              .where(eq(coupons.id, couponCheck.coupon.id));
          }

          await tx.insert(payments).values({
            orderId: order.id,
            methodId: method.id,
            amount: ((total * rate) / 100).toFixed(2),
            currency: method.currency,
          });

          await tx.insert(orderEvents).values({
            orderId: order.id,
            status: "pending_payment",
            note: "Pedido creado",
          });

          return order;
        });

        return { ok: true, orderId: created.id, code: created.code };
      } catch (error) {
        if (error instanceof SlotFullError) {
          return { ok: false, error: "slot" };
        }
        if (error instanceof CouponUnavailableError) {
          return { ok: false, error: "coupon" };
        }
        if (isUniqueViolation(error) && attempt < 2) continue;
        throw error;
      }
    }

    return { ok: false, error: "server" };
  } catch (error) {
    console.error("[createOrder]", error);
    return { ok: false, error: "server" };
  }
}
