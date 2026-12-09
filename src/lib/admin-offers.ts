import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, offerProducts, offers, products } from "@/db/schema";

export type AdminOfferRow = {
  id: string;
  slug: string;
  titleEs: string;
  titleEn: string;
  discountKind: "percent" | "fixed";
  discountValue: number;
  pointsMultiplier: number;
  startsOn: string;
  endsOn: string;
  isActive: boolean;
  sortOrder: number;
  productCount: number;
};

export type AdminOfferDetail = AdminOfferRow & {
  descriptionEs: string | null;
  descriptionEn: string | null;
  productIds: string[];
};

export type OfferProductOption = {
  id: string;
  nameEs: string;
  nameEn: string;
  priceUsdCents: number;
  categoryName: string | null;
  isActive: boolean;
  isAvailable: boolean;
};

export async function getAdminOffers(): Promise<AdminOfferRow[]> {
  return db
    .select({
      id: offers.id,
      slug: offers.slug,
      titleEs: offers.titleEs,
      titleEn: offers.titleEn,
      discountKind: offers.discountKind,
      discountValue: offers.discountValue,
      pointsMultiplier: offers.pointsMultiplier,
      startsOn: offers.startsOn,
      endsOn: offers.endsOn,
      isActive: offers.isActive,
      sortOrder: offers.sortOrder,
      productCount: sql<number>`(
        select count(*)::int from ${offerProducts}
        where ${offerProducts.offerId} = ${offers.id}
      )`,
    })
    .from(offers)
    .orderBy(asc(offers.sortOrder), asc(offers.endsOn), asc(offers.titleEs));
}

export async function getAdminOffer(
  id: string,
): Promise<AdminOfferDetail | null> {
  const [row] = await db
    .select({
      id: offers.id,
      slug: offers.slug,
      titleEs: offers.titleEs,
      titleEn: offers.titleEn,
      descriptionEs: offers.descriptionEs,
      descriptionEn: offers.descriptionEn,
      discountKind: offers.discountKind,
      discountValue: offers.discountValue,
      pointsMultiplier: offers.pointsMultiplier,
      startsOn: offers.startsOn,
      endsOn: offers.endsOn,
      isActive: offers.isActive,
      sortOrder: offers.sortOrder,
      productCount: sql<number>`(
        select count(*)::int from ${offerProducts}
        where ${offerProducts.offerId} = ${offers.id}
      )`,
    })
    .from(offers)
    .where(eq(offers.id, id))
    .limit(1);

  if (!row) return null;

  const productRows = await db
    .select({ productId: offerProducts.productId })
    .from(offerProducts)
    .where(eq(offerProducts.offerId, id));

  return {
    ...row,
    productIds: productRows.map((item) => item.productId),
  };
}

export async function getOfferProductOptions(): Promise<OfferProductOption[]> {
  return db
    .select({
      id: products.id,
      nameEs: products.nameEs,
      nameEn: products.nameEn,
      priceUsdCents: products.priceUsdCents,
      categoryName: categories.nameEs,
      isActive: products.isActive,
      isAvailable: products.isAvailable,
    })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .orderBy(asc(categories.sortOrder), asc(products.nameEs));
}
