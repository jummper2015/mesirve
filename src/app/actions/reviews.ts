"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { orderItems, orders, reviews } from "@/db/schema";
import { getCustomerUser } from "@/lib/auth";

const reviewSchema = z.object({
  productId: z.uuid(),
  orderId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(600).optional().nullable(),
});

export type ReviewResult =
  | { ok: true }
  | { ok: false; error: "auth" | "invalid" | "not_eligible" };

/**
 * Solo compradores con un pedido entregado que incluya el producto pueden
 * reseñar. Se guarda una reseña por producto y pedido; si vuelve a enviarla,
 * se actualiza en lugar de duplicarse.
 */
export async function submitReview(raw: unknown): Promise<ReviewResult> {
  const customer = await getCustomerUser();
  if (!customer) return { ok: false, error: "auth" };

  const parsed = reviewSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const { productId, orderId, rating, comment } = parsed.data;

  try {
    const [eligible] = await db
      .select({ id: orders.id })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.profileId, customer.userId),
          eq(orders.status, "delivered"),
          eq(orderItems.productId, productId),
        ),
      )
      .limit(1);

    if (!eligible) return { ok: false, error: "not_eligible" };

    await db
      .insert(reviews)
      .values({
        productId,
        profileId: customer.userId,
        orderId,
        rating,
        comment: comment?.trim() || null,
      })
      .onConflictDoUpdate({
        target: [reviews.profileId, reviews.orderId, reviews.productId],
        set: {
          rating,
          comment: comment?.trim() || null,
          updatedAt: new Date(),
        },
      });

    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid" };
  }
}
