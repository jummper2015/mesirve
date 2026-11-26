import { and, asc, count, desc, eq, gte, inArray, notInArray } from "drizzle-orm";
import { db } from "@/db";
import {
  currencies,
  deliverySlots,
  fxRates,
  orders,
  paymentMethods,
  payments,
  zones,
} from "@/db/schema";
import { havanaNow } from "@/lib/havana";

export { addDays, havanaNow, havanaToday } from "@/lib/havana";

/* -------------------------------------------------------------------------- */
/* Tipos                                                                      */
/* -------------------------------------------------------------------------- */

export type AdminCurrency = {
  code: string;
  symbol: string;
  decimals: number;
};

export type AdminFxRate = {
  id: string;
  base: string;
  quote: string;
  rate: string;
  effectiveOn: string;
  source: (typeof fxRates.$inferSelect)["source"];
  createdAt: Date;
};

export type AdminZone = {
  id: string;
  name: string;
  feeUsdCents: number;
  isActive: boolean;
  sortOrder: number;
  orderCount: number;
};

export type AdminSlot = {
  id: string;
  deliveryDate: string;
  startTime: string;
  endTime: string;
  capacity: number;
  cutoffAt: Date | null;
  isActive: boolean;
  taken: number;
  /** Ya terminó en La Habana; se conserva para consulta, pero no se ofrece. */
  isPast: boolean;
};

/** ¿El checkout todavía puede ofrecer esta franja? No mira estado ni cupo. */
export function slotCanBeOrdered(
  slot: Pick<AdminSlot, "deliveryDate" | "startTime" | "endTime" | "cutoffAt">,
  now = havanaNow(),
  nowInstant = new Date(),
) {
  if (slot.deliveryDate < now.date) return false;
  if (
    slot.deliveryDate === now.date &&
    slot.endTime.slice(0, 5) <= now.time
  ) {
    return false;
  }
  if (slot.deliveryDate > now.date) return true;
  if (slot.cutoffAt && slot.cutoffAt > nowInstant) return true;
  return slot.startTime.slice(0, 5) > now.time;
}

export type AdminPaymentMethod = {
  id: string;
  code: string;
  countryCode: string | null;
  currency: string;
  provider: (typeof paymentMethods.$inferSelect)["provider"];
  labelEs: string;
  labelEn: string;
  instructionsEs: string | null;
  instructionsEn: string | null;
  accountData: unknown;
  requiresProof: boolean;
  isActive: boolean;
  sortOrder: number;
  paymentCount: number;
};

/* -------------------------------------------------------------------------- */
/* Monedas                                                                    */
/* -------------------------------------------------------------------------- */

/** Monedas activas. USD siempre vale 1 y no necesita tasa. */
export async function getAdminCurrencies(): Promise<AdminCurrency[]> {
  return db
    .select({
      code: currencies.code,
      symbol: currencies.symbol,
      decimals: currencies.decimals,
    })
    .from(currencies)
    .where(eq(currencies.isActive, true))
    .orderBy(asc(currencies.code));
}

/* -------------------------------------------------------------------------- */
/* Tarifas de cambio                                                          */
/* -------------------------------------------------------------------------- */

export async function getAdminFxRates(limit = 120): Promise<AdminFxRate[]> {
  return db
    .select({
      id: fxRates.id,
      base: fxRates.base,
      quote: fxRates.quote,
      rate: fxRates.rate,
      effectiveOn: fxRates.effectiveOn,
      source: fxRates.source,
      createdAt: fxRates.createdAt,
    })
    .from(fxRates)
    .orderBy(desc(fxRates.effectiveOn), desc(fxRates.createdAt))
    .limit(limit);
}

/* -------------------------------------------------------------------------- */
/* Zonas                                                                      */
/* -------------------------------------------------------------------------- */

export async function getAdminZones(): Promise<AdminZone[]> {
  return db
    .select({
      id: zones.id,
      name: zones.name,
      feeUsdCents: zones.feeUsdCents,
      isActive: zones.isActive,
      sortOrder: zones.sortOrder,
      orderCount: count(orders.id),
    })
    .from(zones)
    .leftJoin(orders, eq(orders.zoneId, zones.id))
    .groupBy(zones.id)
    .orderBy(asc(zones.sortOrder), asc(zones.name));
}

export async function getAdminZone(id: string): Promise<AdminZone | null> {
  const [row] = await db
    .select({
      id: zones.id,
      name: zones.name,
      feeUsdCents: zones.feeUsdCents,
      isActive: zones.isActive,
      sortOrder: zones.sortOrder,
      orderCount: count(orders.id),
    })
    .from(zones)
    .leftJoin(orders, eq(orders.zoneId, zones.id))
    .where(eq(zones.id, id))
    .groupBy(zones.id)
    .limit(1);

  return row ?? null;
}

/* -------------------------------------------------------------------------- */
/* Franjas de entrega                                                         */
/* -------------------------------------------------------------------------- */

async function takenBySlot(slotIds: string[]) {
  if (slotIds.length === 0) return new Map<string, number>();

  const rows = await db
    .select({
      slotId: orders.slotId,
      total: count(orders.id),
    })
    .from(orders)
    .where(
      and(
        inArray(orders.slotId, slotIds),
        notInArray(orders.status, ["cancelled", "rejected"]),
      ),
    )
    .groupBy(orders.slotId);

  return new Map(
    rows
      .filter((row) => row.slotId !== null)
      .map((row) => [row.slotId as string, Number(row.total)]),
  );
}

/** Franjas desde hoy en adelante, con cuántos pedidos activos tienen. */
export async function getAdminSlots(limit = 90): Promise<AdminSlot[]> {
  const now = havanaNow();
  const rows = await db
    .select({
      id: deliverySlots.id,
      deliveryDate: deliverySlots.deliveryDate,
      startTime: deliverySlots.startTime,
      endTime: deliverySlots.endTime,
      capacity: deliverySlots.capacity,
      cutoffAt: deliverySlots.cutoffAt,
      isActive: deliverySlots.isActive,
    })
    .from(deliverySlots)
    .where(gte(deliverySlots.deliveryDate, now.date))
    .orderBy(asc(deliverySlots.deliveryDate), asc(deliverySlots.startTime))
    .limit(limit);

  const taken = await takenBySlot(rows.map((row) => row.id));

  return rows.map((row) => ({
    ...row,
    taken: taken.get(row.id) ?? 0,
    isPast:
      row.deliveryDate < now.date ||
      (row.deliveryDate === now.date &&
        row.endTime.slice(0, 5) <= now.time),
  }));
}

export async function getAdminSlot(id: string): Promise<AdminSlot | null> {
  const [row] = await db
    .select({
      id: deliverySlots.id,
      deliveryDate: deliverySlots.deliveryDate,
      startTime: deliverySlots.startTime,
      endTime: deliverySlots.endTime,
      capacity: deliverySlots.capacity,
      cutoffAt: deliverySlots.cutoffAt,
      isActive: deliverySlots.isActive,
    })
    .from(deliverySlots)
    .where(eq(deliverySlots.id, id))
    .limit(1);

  if (!row) return null;

  const now = havanaNow();
  const taken = await takenBySlot([row.id]);
  return {
    ...row,
    taken: taken.get(row.id) ?? 0,
    isPast:
      row.deliveryDate < now.date ||
      (row.deliveryDate === now.date &&
        row.endTime.slice(0, 5) <= now.time),
  };
}

/* -------------------------------------------------------------------------- */
/* Métodos de pago                                                            */
/* -------------------------------------------------------------------------- */

export async function getAdminPaymentMethods(): Promise<AdminPaymentMethod[]> {
  return db
    .select({
      id: paymentMethods.id,
      code: paymentMethods.code,
      countryCode: paymentMethods.countryCode,
      currency: paymentMethods.currency,
      provider: paymentMethods.provider,
      labelEs: paymentMethods.labelEs,
      labelEn: paymentMethods.labelEn,
      instructionsEs: paymentMethods.instructionsEs,
      instructionsEn: paymentMethods.instructionsEn,
      accountData: paymentMethods.accountData,
      requiresProof: paymentMethods.requiresProof,
      isActive: paymentMethods.isActive,
      sortOrder: paymentMethods.sortOrder,
      paymentCount: count(payments.id),
    })
    .from(paymentMethods)
    .leftJoin(payments, eq(payments.methodId, paymentMethods.id))
    .groupBy(paymentMethods.id)
    .orderBy(asc(paymentMethods.sortOrder), asc(paymentMethods.labelEs));
}

export async function getAdminPaymentMethod(
  id: string,
): Promise<AdminPaymentMethod | null> {
  const [row] = await db
    .select({
      id: paymentMethods.id,
      code: paymentMethods.code,
      countryCode: paymentMethods.countryCode,
      currency: paymentMethods.currency,
      provider: paymentMethods.provider,
      labelEs: paymentMethods.labelEs,
      labelEn: paymentMethods.labelEn,
      instructionsEs: paymentMethods.instructionsEs,
      instructionsEn: paymentMethods.instructionsEn,
      accountData: paymentMethods.accountData,
      requiresProof: paymentMethods.requiresProof,
      isActive: paymentMethods.isActive,
      sortOrder: paymentMethods.sortOrder,
      paymentCount: count(payments.id),
    })
    .from(paymentMethods)
    .leftJoin(payments, eq(payments.methodId, paymentMethods.id))
    .where(eq(paymentMethods.id, id))
    .groupBy(paymentMethods.id)
    .limit(1);

  return row ?? null;
}
