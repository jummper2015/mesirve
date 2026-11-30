"use server";

import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { favorites, products } from "@/db/schema";
import { getCustomerUser } from "@/lib/auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getFavoriteIds(): Promise<string[]> {
  const user = await getCustomerUser();
  if (!user) return [];

  const rows = await db
    .select({ productId: favorites.productId })
    .from(favorites)
    .where(eq(favorites.profileId, user.userId));

  return rows.map((row) => row.productId);
}

/**
 * Reemplaza el conjunto de favoritos de la cuenta. La lista es pequeña y así
 * el dispositivo y la cuenta quedan exactamente iguales tras cada cambio.
 */
export async function saveFavoriteIds(ids: string[]): Promise<void> {
  const user = await getCustomerUser();
  if (!user) return;

  const unique = [...new Set(ids.filter((id) => UUID.test(id)))];
  const valid = unique.length
    ? await db
        .select({ id: products.id })
        .from(products)
        .where(inArray(products.id, unique))
    : [];

  await db.transaction(async (tx) => {
    await tx.delete(favorites).where(eq(favorites.profileId, user.userId));

    if (valid.length > 0) {
      await tx.insert(favorites).values(
        valid.map((product) => ({
          profileId: user.userId,
          productId: product.id,
        })),
      );
    }
  });
}
