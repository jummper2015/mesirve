"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  couponRedemptions,
  coupons,
  orderEvents,
  orders,
  payments,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  creditManagerCommission,
  creditOrderLoyalty,
  refundOrderPoints,
  releaseWelcomeBonus,
  reverseManagerCommission,
} from "@/lib/loyalty-server";
import { NEXT_STATUS, type OrderStatus } from "@/lib/order-status";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function releaseCoupon(tx: Transaction, orderId: string) {
  const [redemption] = await tx
    .delete(couponRedemptions)
    .where(eq(couponRedemptions.orderId, orderId))
    .returning({ couponId: couponRedemptions.couponId });

  if (!redemption) return;

  await tx
    .update(coupons)
    .set({ usedCount: sql`greatest(${coupons.usedCount} - 1, 0)` })
    .where(eq(coupons.id, redemption.couponId));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readOrderId(formData: FormData): string {
  const value = String(formData.get("orderId") ?? "");
  if (!UUID.test(value)) redirect("/admin/pedidos");
  return value;
}

function backTo(orderId: string, error?: string): never {
  redirect(`/admin/pedidos/${orderId}${error ? `?error=${error}` : ""}`);
}

export async function approvePayment(formData: FormData) {
  const { profile } = await requireAdmin();
  const orderId = readOrderId(formData);

  const [order] = await db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) redirect("/admin/pedidos");
  if (order.status !== "pending_payment" && order.status !== "payment_review") {
    backTo(orderId, "state");
  }

  const [payment] = await db
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.orderId, orderId))
    .limit(1);

  if (!payment) backTo(orderId, "state");

  await db.transaction(async (tx) => {
    await tx
      .update(payments)
      .set({
        status: "approved",
        rejectionReason: null,
        reviewedBy: profile.id,
        reviewedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    await tx
      .update(orders)
      .set({ status: "paid", paidAt: new Date(), updatedAt: new Date() })
      .where(eq(orders.id, orderId));

    await tx.insert(orderEvents).values({
      orderId,
      status: "paid",
      note: "Pago aprobado por el equipo",
      createdBy: profile.id,
    });

    await creditManagerCommission(tx, orderId);
  });

  revalidatePath(`/admin/pedidos/${orderId}`);
  backTo(orderId);
}

export async function rejectPayment(formData: FormData) {
  const { profile } = await requireAdmin();
  const orderId = readOrderId(formData);
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 3) backTo(orderId, "reason");

  const [order] = await db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) redirect("/admin/pedidos");
  if (order.status !== "pending_payment" && order.status !== "payment_review") {
    backTo(orderId, "state");
  }

  const [payment] = await db
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.orderId, orderId))
    .limit(1);

  if (!payment) backTo(orderId, "state");

  await db.transaction(async (tx) => {
    await tx
      .update(payments)
      .set({
        status: "rejected",
        rejectionReason: reason,
        reviewedBy: profile.id,
        reviewedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    await tx
      .update(orders)
      .set({ status: "rejected", updatedAt: new Date() })
      .where(eq(orders.id, orderId));

    await releaseCoupon(tx, orderId);
    await refundOrderPoints(tx, orderId);
    await releaseWelcomeBonus(tx, orderId);
    await reverseManagerCommission(tx, orderId);

    await tx.insert(orderEvents).values({
      orderId,
      status: "rejected",
      note: `Pago rechazado: ${reason}`,
      createdBy: profile.id,
    });
  });

  revalidatePath(`/admin/pedidos/${orderId}`);
  backTo(orderId);
}

export async function advanceOrder(formData: FormData) {
  const { profile } = await requireAdmin();
  const orderId = readOrderId(formData);

  const [order] = await db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) redirect("/admin/pedidos");

  const next: OrderStatus | undefined = NEXT_STATUS[order.status];
  if (!next) backTo(orderId, "state");

  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({
        status: next,
        updatedAt: new Date(),
        ...(next === "delivered" ? { deliveredAt: new Date() } : {}),
      })
      .where(eq(orders.id, orderId));

    await tx.insert(orderEvents).values({
      orderId,
      status: next,
      note: null,
      createdBy: profile.id,
    });

    if (next === "delivered") {
      await creditOrderLoyalty(tx, orderId);
    }
  });

  revalidatePath(`/admin/pedidos/${orderId}`);
  backTo(orderId);
}

export async function cancelOrder(formData: FormData) {
  const { profile } = await requireAdmin();
  const orderId = readOrderId(formData);
  const reason = String(formData.get("reason") ?? "").trim();

  const [order] = await db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) redirect("/admin/pedidos");
  if (
    order.status === "delivered" ||
    order.status === "cancelled" ||
    order.status === "rejected"
  ) {
    backTo(orderId, "state");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(orders.id, orderId));

    await releaseCoupon(tx, orderId);
    await refundOrderPoints(tx, orderId);
    await releaseWelcomeBonus(tx, orderId);
    await reverseManagerCommission(tx, orderId);

    await tx.insert(orderEvents).values({
      orderId,
      status: "cancelled",
      note: reason ? `Cancelado: ${reason}` : "Cancelado por el equipo",
      createdBy: profile.id,
    });
  });

  revalidatePath(`/admin/pedidos/${orderId}`);
  backTo(orderId);
}
