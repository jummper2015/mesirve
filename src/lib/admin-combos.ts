import { asc, count, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  comboItems,
  comboSlotOptions,
  comboSlots,
  combos,
  orderItems,
  products,
  productVariants,
  settings,
} from "@/db/schema";

export type AdminComboRow = {
  id: string;
  slug: string;
  kind: "house" | "builder";
  nameEs: string;
  nameEn: string;
  priceUsdCents: number;
  discountBps: number;
  allowExtras: boolean;
  maxExtras: number;
  imageUrl: string | null;
  isActive: boolean;
  isAvailable: boolean;
  sortOrder: number;
  itemCount: number;
  orderCount: number;
};

export type AdminComboDetail = AdminComboRow & {
  descriptionEs: string | null;
  descriptionEn: string | null;
  createdAt: Date;
};

export type AdminComboItem = {
  id: string;
  comboId: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  sortOrder: number;
  productNameEs: string;
  productNameEn: string;
  productPriceUsdCents: number;
  variantNameEs: string | null;
  variantNameEn: string | null;
};

export type AdminComboSlotOption = {
  id: string;
  slotId: string;
  productId: string;
  variantId: string | null;
  priceDeltaCents: number;
  productNameEs: string;
  productNameEn: string;
};

export type AdminComboSlot = {
  id: string;
  comboId: string;
  labelEs: string;
  labelEn: string;
  minSelect: number;
  maxSelect: number;
  sortOrder: number;
  options: AdminComboSlotOption[];
};

export type ComboSettings = {
  customDiscountBps: number;
  customMinProducts: number;
  customMaxProducts: number;
};

export type ComboProductOption = {
  id: string;
  nameEs: string;
  nameEn: string;
  priceUsdCents: number;
  categoryName: string | null;
  isActive: boolean;
  isAvailable: boolean;
};

function settingNumber(
  rows: { key: string; value: unknown }[],
  key: string,
  field: string,
  fallback: number,
) {
  const row = rows.find((item) => item.key === key);
  if (!row || typeof row.value !== "object" || row.value === null) {
    return fallback;
  }
  const value = (row.value as Record<string, unknown>)[field];
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : fallback;
}

export async function getComboSettings(): Promise<ComboSettings> {
  const rows = await db
    .select({ key: settings.key, value: settings.value })
    .from(settings)
    .where(
      inArray(settings.key, [
        "combo.custom_discount_bps",
        "combo.custom_min_products",
        "combo.custom_max_products",
      ]),
    );

  return {
    customDiscountBps: Math.min(
      5000,
      settingNumber(rows, "combo.custom_discount_bps", "bps", 1000),
    ),
    customMinProducts: Math.max(
      1,
      settingNumber(rows, "combo.custom_min_products", "count", 3),
    ),
    customMaxProducts: Math.max(
      1,
      settingNumber(rows, "combo.custom_max_products", "count", 20),
    ),
  };
}

export async function getAdminCombos(): Promise<AdminComboRow[]> {
  const rows = await db
    .select({
      id: combos.id,
      slug: combos.slug,
      kind: combos.kind,
      nameEs: combos.nameEs,
      nameEn: combos.nameEn,
      priceUsdCents: combos.priceUsdCents,
      discountBps: combos.discountBps,
      allowExtras: combos.allowExtras,
      maxExtras: combos.maxExtras,
      imageUrl: combos.imageUrl,
      isActive: combos.isActive,
      isAvailable: combos.isAvailable,
      sortOrder: combos.sortOrder,
      itemCount: sql<number>`(
        select count(*)::int from ${comboItems}
        where ${comboItems.comboId} = ${combos.id}
      )`,
      orderCount: sql<number>`(
        select count(*)::int from ${orderItems}
        where ${orderItems.comboId} = ${combos.id}
      )`,
    })
    .from(combos)
    .orderBy(asc(combos.sortOrder), asc(combos.nameEs));

  return rows;
}

export async function getAdminCombo(
  id: string,
): Promise<AdminComboDetail | null> {
  const [row] = await db
    .select({
      id: combos.id,
      slug: combos.slug,
      kind: combos.kind,
      nameEs: combos.nameEs,
      nameEn: combos.nameEn,
      descriptionEs: combos.descriptionEs,
      descriptionEn: combos.descriptionEn,
      priceUsdCents: combos.priceUsdCents,
      discountBps: combos.discountBps,
      allowExtras: combos.allowExtras,
      maxExtras: combos.maxExtras,
      imageUrl: combos.imageUrl,
      isActive: combos.isActive,
      isAvailable: combos.isAvailable,
      sortOrder: combos.sortOrder,
      createdAt: combos.createdAt,
      itemCount: sql<number>`(
        select count(*)::int from ${comboItems}
        where ${comboItems.comboId} = ${combos.id}
      )`,
      orderCount: sql<number>`(
        select count(*)::int from ${orderItems}
        where ${orderItems.comboId} = ${combos.id}
      )`,
    })
    .from(combos)
    .where(eq(combos.id, id))
    .limit(1);

  return row ?? null;
}

export async function getAdminComboItems(
  comboId: string,
): Promise<AdminComboItem[]> {
  return db
    .select({
      id: comboItems.id,
      comboId: comboItems.comboId,
      productId: comboItems.productId,
      variantId: comboItems.variantId,
      quantity: comboItems.quantity,
      sortOrder: comboItems.sortOrder,
      productNameEs: products.nameEs,
      productNameEn: products.nameEn,
      productPriceUsdCents: products.priceUsdCents,
      variantNameEs: productVariants.nameEs,
      variantNameEn: productVariants.nameEn,
    })
    .from(comboItems)
    .innerJoin(products, eq(products.id, comboItems.productId))
    .leftJoin(
      productVariants,
      eq(productVariants.id, comboItems.variantId),
    )
    .where(eq(comboItems.comboId, comboId))
    .orderBy(asc(comboItems.sortOrder), asc(products.nameEs));
}

export async function getAdminComboSlots(
  comboId: string,
): Promise<AdminComboSlot[]> {
  const slots = await db
    .select({
      id: comboSlots.id,
      comboId: comboSlots.comboId,
      labelEs: comboSlots.labelEs,
      labelEn: comboSlots.labelEn,
      minSelect: comboSlots.minSelect,
      maxSelect: comboSlots.maxSelect,
      sortOrder: comboSlots.sortOrder,
    })
    .from(comboSlots)
    .where(eq(comboSlots.comboId, comboId))
    .orderBy(asc(comboSlots.sortOrder), asc(comboSlots.labelEs));

  if (slots.length === 0) return [];

  const options = await db
    .select({
      id: comboSlotOptions.id,
      slotId: comboSlotOptions.slotId,
      productId: comboSlotOptions.productId,
      variantId: comboSlotOptions.variantId,
      priceDeltaCents: comboSlotOptions.priceDeltaCents,
      productNameEs: products.nameEs,
      productNameEn: products.nameEn,
    })
    .from(comboSlotOptions)
    .innerJoin(products, eq(products.id, comboSlotOptions.productId))
    .where(
      inArray(
        comboSlotOptions.slotId,
        slots.map((slot) => slot.id),
      ),
    );

  return slots.map((slot) => ({
    ...slot,
    options: options.filter((option) => option.slotId === slot.id),
  }));
}

export async function getComboProductOptions(): Promise<ComboProductOption[]> {
  return db
    .select({
      id: products.id,
      nameEs: products.nameEs,
      nameEn: products.nameEn,
      priceUsdCents: products.priceUsdCents,
      categoryName: sql<string | null>`(
        select name_es from categories
        where categories.id = ${products.categoryId}
      )`,
      isActive: products.isActive,
      isAvailable: products.isAvailable,
    })
    .from(products)
    .orderBy(asc(products.nameEs));
}

export async function getComboOrderCount(comboId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(orderItems)
    .where(eq(orderItems.comboId, comboId));
  return Number(row?.value ?? 0);
}
