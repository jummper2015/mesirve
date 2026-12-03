"use server";

import { and, desc, eq, inArray, like, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  comboSlotOptions,
  comboSlots,
  combos,
  deliverySlots,
  fxRates,
  modifiers,
  orderEvents,
  orderItems,
  orders,
  paymentMethods,
  payments,
  productModifierGroups,
  productPackaging,
  products,
  productVariants,
  zones,
} from "@/db/schema";
import { getCustomerUser } from "@/lib/auth";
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
        | "throttle"
        | "server";
    };

class SlotFullError extends Error {}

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
  }[];
};

type PricedItem = {
  productId: string | null;
  comboId: string | null;
  variantId: string | null;
  packagingId: string | null;
  packagingNameSnapshot: string | null;
  packagingUnits: number | null;
  nameSnapshot: string;
  unitPriceUsdCents: number;
  quantity: number;
  lineTotalUsdCents: number;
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

  const productIds = [...new Set(productLines.map((line) => line.refId))];
  const comboIds = [...new Set(comboLines.map((line) => line.refId))];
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
      const product = productMap.get(line.refId);
      if (!product || !product.isActive || !product.isAvailable) return null;

      let unitPrice = product.priceUsdCents;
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
        variantId: line.variantId ?? null,
        packagingId,
        packagingNameSnapshot,
        packagingUnits,
        nameSnapshot: snapshotName,
        unitPriceUsdCents: unitPrice,
        quantity: line.qty,
        lineTotalUsdCents: unitPrice * line.qty,
        modifiers: modifiersSnapshot.length ? modifiersSnapshot : null,
        comboSelection: null,
      });
      continue;
    }

    const combo = comboMap.get(line.refId);
    if (!combo || !combo.isActive || !combo.isAvailable) return null;

    let unitPrice = combo.priceUsdCents;
    let selectionSnapshot: ComboSelectionSnapshot[] = [];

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
    } else {
      selectionSnapshot = [];
    }

    if (unitPrice < 0) return null;

    priced.push({
      productId: null,
      comboId: combo.id,
      variantId: null,
      packagingId: null,
      packagingNameSnapshot: null,
      packagingUnits: null,
      nameSnapshot: combo.nameEs,
      unitPriceUsdCents: unitPrice,
      quantity: line.qty,
      lineTotalUsdCents: unitPrice * line.qty,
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
    const total = subtotal + deliveryFee;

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
              totalUsdCents: total,
              displayCurrency: method.currency,
              fxRateUsed: rate.toFixed(8),
            })
            .returning({ id: orders.id, code: orders.code });

          await tx.insert(orderItems).values(
            priced.map((item) => ({
              orderId: order.id,
              productId: item.productId,
              comboId: item.comboId,
              variantId: item.variantId,
              packagingId: item.packagingId,
              packagingNameSnapshot: item.packagingNameSnapshot,
              packagingUnits: item.packagingUnits,
              nameSnapshot: item.nameSnapshot,
              unitPriceUsdCents: item.unitPriceUsdCents,
              quantity: item.quantity,
              lineTotalUsdCents: item.lineTotalUsdCents,
              modifiers: item.modifiers,
              comboSelection: item.comboSelection,
            })),
          );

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
