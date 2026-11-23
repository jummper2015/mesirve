import type { orders, payments } from "@/db/schema";

export type OrderStatus = (typeof orders.$inferSelect)["status"];
export type PaymentStatus = (typeof payments.$inferSelect)["status"];

export const ORDER_STATUSES: OrderStatus[] = [
  "pending_payment",
  "payment_review",
  "paid",
  "preparing",
  "on_the_way",
  "delivered",
  "cancelled",
  "rejected",
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Pendiente de pago",
  payment_review: "Pago en revisión",
  paid: "Pagado",
  preparing: "En preparación",
  on_the_way: "En ruta",
  delivered: "Entregado",
  cancelled: "Cancelado",
  rejected: "Rechazado",
};

export const ORDER_STATUS_BADGE: Record<OrderStatus, string> = {
  pending_payment: "bg-amber-100 text-amber-900",
  payment_review: "bg-sky-100 text-sky-900",
  paid: "bg-emerald-100 text-emerald-900",
  preparing: "bg-orange-100 text-orange-900",
  on_the_way: "bg-indigo-100 text-indigo-900",
  delivered: "bg-leaf/15 text-leaf",
  cancelled: "bg-stone-200 text-stone-700",
  rejected: "bg-red-100 text-red-900",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Pendiente",
  proof_received: "Comprobante recibido",
  approved: "Aprobado",
  rejected: "Rechazado",
};

/** Estados en los que el pedido sigue vivo y se puede operar. */
export const ACTIVE_STATUSES: OrderStatus[] = [
  "pending_payment",
  "payment_review",
  "paid",
  "preparing",
  "on_the_way",
];

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  paid: "preparing",
  preparing: "on_the_way",
  on_the_way: "delivered",
};

export const NEXT_ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  paid: "Empezar preparación",
  preparing: "Marcar en ruta",
  on_the_way: "Marcar entregado",
};

export function parseOrderStatus(value: string | undefined): OrderStatus | null {
  return value && (ORDER_STATUSES as string[]).includes(value)
    ? (value as OrderStatus)
    : null;
}
