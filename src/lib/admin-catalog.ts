import { and, asc, count, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, productPackaging, products } from "@/db/schema";
import type { ProductStatusFilter } from "@/lib/admin-catalog-form";

export type AdminCategory = {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  coverImageUrl: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
};

export type CategoryOption = {
  id: string;
  nameEs: string;
  isActive: boolean;
};

export type AdminProductRow = {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  priceUsdCents: number;
  compareAtPriceUsdCents: number | null;
  imageUrl: string | null;
  isActive: boolean;
  isAvailable: boolean;
  sortOrder: number;
  updatedAt: Date;
  categoryId: string | null;
  categoryName: string | null;
};

export type AdminProductDetail = AdminProductRow & {
  descriptionEs: string | null;
  descriptionEn: string | null;
  maxPerOrder: number | null;
  prepMinutes: number | null;
  createdAt: Date;
};

export type AdminPackaging = {
  id: string;
  productId: string;
  kind: "unit" | "box" | "basket" | "sack" | "tube";
  nameEs: string;
  nameEn: string;
  unitsPerPack: number;
  priceUsdCents: number;
  isActive: boolean;
  sortOrder: number;
};

export type AdminProductFilters = {
  query?: string;
  category?: string;
  status?: ProductStatusFilter;
};

/** Todas las categorías, incluidas las inactivas, con cuántos productos tienen. */
export async function getAdminCategories(): Promise<AdminCategory[]> {
  return db
    .select({
      id: categories.id,
      slug: categories.slug,
      nameEs: categories.nameEs,
      nameEn: categories.nameEn,
      descriptionEs: categories.descriptionEs,
      descriptionEn: categories.descriptionEn,
      coverImageUrl: categories.coverImageUrl,
      icon: categories.icon,
      sortOrder: categories.sortOrder,
      isActive: categories.isActive,
      productCount: count(products.id),
    })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.nameEs));
}

export async function getAdminCategory(
  id: string,
): Promise<AdminCategory | null> {
  const [row] = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      nameEs: categories.nameEs,
      nameEn: categories.nameEn,
      descriptionEs: categories.descriptionEs,
      descriptionEn: categories.descriptionEn,
      coverImageUrl: categories.coverImageUrl,
      icon: categories.icon,
      sortOrder: categories.sortOrder,
      isActive: categories.isActive,
      productCount: count(products.id),
    })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .where(eq(categories.id, id))
    .groupBy(categories.id)
    .limit(1);

  return row ?? null;
}

export async function getCategoryOptions(): Promise<CategoryOption[]> {
  return db
    .select({
      id: categories.id,
      nameEs: categories.nameEs,
      isActive: categories.isActive,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.nameEs));
}

export async function getAdminProducts(
  filters: AdminProductFilters = {},
): Promise<AdminProductRow[]> {
  const conditions: SQL[] = [];

  if (filters.category) {
    conditions.push(eq(products.categoryId, filters.category));
  }

  switch (filters.status) {
    case "disponibles":
      conditions.push(eq(products.isActive, true), eq(products.isAvailable, true));
      break;
    case "agotados":
      conditions.push(eq(products.isActive, true), eq(products.isAvailable, false));
      break;
    case "ocultos":
      conditions.push(eq(products.isActive, false));
      break;
    default:
      break;
  }

  const term = filters.query?.trim();
  if (term) {
    const like = `%${term}%`;
    const search = or(
      ilike(products.nameEs, like),
      ilike(products.nameEn, like),
      ilike(products.slug, like),
    );
    if (search) conditions.push(search);
  }

  return db
    .select({
      id: products.id,
      slug: products.slug,
      nameEs: products.nameEs,
      nameEn: products.nameEn,
      priceUsdCents: products.priceUsdCents,
      compareAtPriceUsdCents: products.compareAtPriceUsdCents,
      imageUrl: products.imageUrl,
      isActive: products.isActive,
      isAvailable: products.isAvailable,
      sortOrder: products.sortOrder,
      updatedAt: products.updatedAt,
      categoryId: products.categoryId,
      categoryName: categories.nameEs,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(products.sortOrder), asc(products.nameEs));
}

export async function getAdminProduct(
  id: string,
): Promise<AdminProductDetail | null> {
  const [row] = await db
    .select({
      id: products.id,
      slug: products.slug,
      nameEs: products.nameEs,
      nameEn: products.nameEn,
      descriptionEs: products.descriptionEs,
      descriptionEn: products.descriptionEn,
      priceUsdCents: products.priceUsdCents,
      compareAtPriceUsdCents: products.compareAtPriceUsdCents,
      imageUrl: products.imageUrl,
      isActive: products.isActive,
      isAvailable: products.isAvailable,
      maxPerOrder: products.maxPerOrder,
      prepMinutes: products.prepMinutes,
      sortOrder: products.sortOrder,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
      categoryId: products.categoryId,
      categoryName: categories.nameEs,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.id, id))
    .limit(1);

  return row ?? null;
}

export async function getAdminPackaging(
  productId: string,
): Promise<AdminPackaging[]> {
  return db
    .select({
      id: productPackaging.id,
      productId: productPackaging.productId,
      kind: productPackaging.kind,
      nameEs: productPackaging.nameEs,
      nameEn: productPackaging.nameEn,
      unitsPerPack: productPackaging.unitsPerPack,
      priceUsdCents: productPackaging.priceUsdCents,
      isActive: productPackaging.isActive,
      sortOrder: productPackaging.sortOrder,
    })
    .from(productPackaging)
    .where(eq(productPackaging.productId, productId))
    .orderBy(asc(productPackaging.sortOrder), asc(productPackaging.unitsPerPack));
}

export async function getAdminCatalogCounts() {
  const [[total], [active], [unavailable], [categoryCount]] = await Promise.all([
    db.select({ value: count() }).from(products),
    db
      .select({ value: count() })
      .from(products)
      .where(and(eq(products.isActive, true), eq(products.isAvailable, true))),
    db
      .select({ value: count() })
      .from(products)
      .where(and(eq(products.isActive, true), eq(products.isAvailable, false))),
    db.select({ value: count() }).from(categories),
  ]);

  return {
    total: total?.value ?? 0,
    available: active?.value ?? 0,
    unavailable: unavailable?.value ?? 0,
    categories: categoryCount?.value ?? 0,
  };
}
