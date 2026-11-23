import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  deliverySlots,
  orderEvents,
  orders,
  payments,
  zones,
} from "@/db/schema";
import { parseOrderStatus } from "@/lib/order-status";

export type AdminOrderRow = {
  id: string;
  code: string;
  status: (typeof orders.$inferSelect)["status"];
  createdAt: Date;
  buyerName: string;
  buyerEmail: string;
  recipientName: string;
  recipientPhone: string;
  zoneName: string | null;
  totalUsdCents: number;
  currency: string | null;
  amount: string | null;
  paymentStatus: (typeof payments.$inferSelect)["status"] | null;
  slotDate: string | null;
  slotStart: string | null;
  slotEnd: string | null;
};

export async function getAdminOrders({
  status,
  query,
}: {
  status?: string;
  query?: string;
}): Promise<AdminOrderRow[]> {
  const filters = [];
  const parsed = parseOrderStatus(status);
  if (parsed) filters.push(eq(orders.status, parsed));

  const term = query?.trim();
  if (term) {
    filters.push(
      or(
        ilike(orders.code, `%${term}%`),
        ilike(orders.buyerEmail, `%${term}%`),
        ilike(orders.buyerName, `%${term}%`),
        ilike(orders.recipientName, `%${term}%`),
      ),
    );
  }

  return db
    .select({
      id: orders.id,
      code: orders.code,
      status: orders.status,
      createdAt: orders.createdAt,
      buyerName: orders.buyerName,
      buyerEmail: orders.buyerEmail,
      recipientName: orders.recipientName,
      recipientPhone: orders.recipientPhone,
      zoneName: zones.name,
      totalUsdCents: orders.totalUsdCents,
      currency: payments.currency,
      amount: payments.amount,
      paymentStatus: payments.status,
      slotDate: deliverySlots.deliveryDate,
      slotStart: deliverySlots.startTime,
      slotEnd: deliverySlots.endTime,
    })
    .from(orders)
    .leftJoin(zones, eq(zones.id, orders.zoneId))
    .leftJoin(payments, eq(payments.orderId, orders.id))
    .leftJoin(deliverySlots, eq(deliverySlots.id, orders.slotId))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(100);
}

export async function getAdminCounts() {
  return db
    .select({
      status: orders.status,
      count: sql<number>`count(*)::int`,
    })
    .from(orders)
    .groupBy(orders.status);
}

export async function getOrderEvents(orderId: string) {
  return db
    .select({
      id: orderEvents.id,
      status: orderEvents.status,
      note: orderEvents.note,
      createdAt: orderEvents.createdAt,
    })
    .from(orderEvents)
    .where(eq(orderEvents.orderId, orderId))
    .orderBy(asc(orderEvents.createdAt));
}
