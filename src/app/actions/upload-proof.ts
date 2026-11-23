"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orders, payments } from "@/db/schema";
import { getStorageClient, PROOF_BUCKET } from "@/lib/supabase/storage";

export type ProofErrorCode =
  | "invalid"
  | "not_found"
  | "closed"
  | "no_payment"
  | "approved"
  | "file_size"
  | "file_type"
  | "missing"
  | "tx_short"
  | "tx_long"
  | "tx_taken"
  | "reference_long"
  | "storage"
  | "unknown";

export type ProofResult = { ok: true } | { ok: false; code: ProofErrorCode };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SIZE = 5 * 1024 * 1024;
const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505"
  );
}

/**
 * Sube el comprobante de pago del cliente y deja el pedido en revisión.
 * Acción pública: el uuid del pedido es el secreto.
 */
export async function uploadPaymentProof(
  formData: FormData,
): Promise<ProofResult> {
  const orderId = String(formData.get("orderId") ?? "");
  if (!UUID.test(orderId)) return { ok: false, code: "invalid" };

  const [order] = await db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) return { ok: false, code: "not_found" };
  if (
    order.status === "delivered" ||
    order.status === "cancelled"
  ) {
    return { ok: false, code: "closed" };
  }

  const [payment] = await db
    .select({ id: payments.id, status: payments.status })
    .from(payments)
    .where(eq(payments.orderId, orderId))
    .limit(1);

  if (!payment) return { ok: false, code: "no_payment" };
  if (payment.status === "approved") return { ok: false, code: "approved" };

  const file = formData.get("proof");
  const txHash = String(formData.get("txHash") ?? "").trim();
  const reference = String(formData.get("reference") ?? "").trim();

  if (txHash.length > 200) return { ok: false, code: "tx_long" };
  if (txHash.length > 0 && txHash.length < 6) {
    return { ok: false, code: "tx_short" };
  }
  if (reference.length > 160) return { ok: false, code: "reference_long" };

  const hasFile = file instanceof File && file.size > 0;
  if (!hasFile && !txHash) return { ok: false, code: "missing" };

  let objectPath: string | null = null;

  if (hasFile) {
    if (file.size > MAX_SIZE) return { ok: false, code: "file_size" };
    const ext = EXT_BY_TYPE[file.type];
    if (!ext) return { ok: false, code: "file_type" };

    objectPath = `${orderId}/${Date.now()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error } = await getStorageClient()
      .storage.from(PROOF_BUCKET)
      .upload(objectPath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("[proof-upload] storage:", error.message);
      return { ok: false, code: "storage" };
    }
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(payments)
        .set({
          ...(objectPath ? { proofUrl: objectPath } : {}),
          ...(txHash ? { txHash } : {}),
          ...(reference ? { reference } : {}),
          status: "proof_received",
          rejectionReason: null,
          reviewedAt: null,
          reviewedBy: null,
        })
        .where(eq(payments.id, payment.id));

      if (order.status === "pending_payment" || order.status === "rejected") {
        await tx
          .update(orders)
          .set({ status: "payment_review", updatedAt: new Date() })
          .where(eq(orders.id, orderId));

        await tx.insert(orderEvents).values({
          orderId,
          status: "payment_review",
          note: "Comprobante de pago recibido",
        });
      }
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, code: "tx_taken" };
    console.error("[proof-upload] db:", error);
    return { ok: false, code: "unknown" };
  }

  return { ok: true };
}
