import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import {
  categories,
  combos,
  comboSlotOptions,
  comboSlots,
  deliverySlots,
  fxRates,
  modifierGroups,
  modifiers,
  orderItems,
  orders,
  paymentMethods,
  payments,
  productModifierGroups,
  products,
  productVariants,
  zones,
} from "@/db/schema";
import type { CatalogItem, Category, Zone } from "./catalog";
import { havanaNow, havanaToday } from "./havana";

const TINTS = [
  "from-[#f7d9c4] to-[#eeb892]",
  "from-[#f6e3cf] to-[#e9c9a4]",
  "from-[#f3d6c0] to-[#dfa878]",
  "from-[#f2e2c8] to-[#dcc08d]",
  "from-[#dce8dc] to-[#b7cfb8]",
  "from-[#f5e6cf] to-[#e3c79b]",
];

function monogram(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/** Color estable por categoría: la tarjeta y la ficha usan el mismo tono. */
function tintFor(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return TINTS[hash % TINTS.length];
}

const productSelection = {
  id: products.id,
  slug: products.slug,
  nameEs: products.nameEs,
  nameEn: products.nameEn,
  descriptionEs: products.descriptionEs,
  descriptionEn: products.descriptionEn,
  priceUsdCents: products.priceUsdCents,
  compareAtPriceUsdCents: products.compareAtPriceUsdCents,
  imageUrl: products.imageUrl,
  categoryId: products.categoryId,
  categorySlug: categories.slug,
};

type ProductRow = {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  priceUsdCents: number;
  compareAtPriceUsdCents: number | null;
  imageUrl: string | null;
  categoryId: string | null;
  categorySlug: string | null;
};

function toProductItem(row: ProductRow): CatalogItem {
  return {
    id: row.id,
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    description: { es: row.descriptionEs ?? "", en: row.descriptionEn ?? "" },
    priceUsdCents: row.priceUsdCents,
    compareAtPriceUsdCents: row.compareAtPriceUsdCents,
    imageUrl: row.imageUrl,
    categorySlug: row.categorySlug,
    kind: "product",
    tint: tintFor(row.categorySlug ?? row.slug),
    monogram: monogram(row.nameEs),
  };
}

/** Tasa más reciente por moneda. USD siempre es 1. */
export const getFxRates = cache(async (): Promise<Record<string, number>> => {
  const rows = await db
    .select({ quote: fxRates.quote, rate: fxRates.rate })
    .from(fxRates)
    .where(lte(fxRates.effectiveOn, havanaToday()))
    .orderBy(desc(fxRates.effectiveOn));

  const rates: Record<string, number> = { USD: 1 };
  for (const row of rows) {
    if (!(row.quote in rates)) {
      rates[row.quote] = Number(row.rate);
    }
  }
  return rates;
});

/** Zonas activas de entrega, con su tarifa fija en USD. */
export const getZones = cache(async (): Promise<Zone[]> => {
  return db
    .select({
      id: zones.id,
      name: zones.name,
      feeUsdCents: zones.feeUsdCents,
    })
    .from(zones)
    .where(eq(zones.isActive, true))
    .orderBy(asc(zones.sortOrder), asc(zones.name));
});

export const getCategories = cache(async (): Promise<Category[]> => {
  const rows = await db
    .select({
      slug: categories.slug,
      nameEs: categories.nameEs,
      nameEn: categories.nameEn,
      icon: categories.icon,
    })
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder));

  return rows.map((row) => ({
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    icon: row.icon,
  }));
});

/** Productos disponibles, con filtro opcional por categoría y búsqueda. */
export async function getCatalog(
  filters: { query?: string; category?: string } = {},
): Promise<CatalogItem[]> {
  const conditions: SQL[] = [
    eq(products.isActive, true),
    eq(products.isAvailable, true),
    // Una categoría archivada oculta sus productos de la tienda.
    or(isNull(categories.id), eq(categories.isActive, true))!,
  ];

  if (filters.category) {
    conditions.push(eq(categories.slug, filters.category));
  }

  const term = filters.query?.trim();
  if (term) {
    const like = `%${term}%`;
    const search = or(
      ilike(products.nameEs, like),
      ilike(products.nameEn, like),
      ilike(products.descriptionEs, like),
      ilike(products.descriptionEn, like),
    );
    if (search) conditions.push(search);
  }

  const rows = await db
    .select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(asc(products.sortOrder), asc(products.nameEs));

  return rows.map(toProductItem);
}

/** Condiciones de visibilidad pública de un producto (incluye su categoría). */
function visibleProductConditions(): SQL[] {
  return [
    eq(products.isActive, true),
    eq(products.isAvailable, true),
    or(isNull(categories.id), eq(categories.isActive, true))!,
  ];
}

/** Slugs públicos para el sitemap, sin pasar por las cachés de React. */
export async function getSitemapData(): Promise<{
  products: { slug: string; imageUrl: string | null }[];
  categories: string[];
}> {
  const [productRows, categoryRows] = await Promise.all([
    db
      .select({ slug: products.slug, imageUrl: products.imageUrl })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...visibleProductConditions()))
      .orderBy(asc(products.sortOrder), asc(products.nameEs)),
    db
      .select({ slug: categories.slug })
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.sortOrder)),
  ]);

  return {
    products: productRows,
    categories: categoryRows.map((row) => row.slug),
  };
}

/** Productos de la misma categoría para la ficha; completa con otros si faltan. */
export async function getRelatedProducts(
  productId: string,
  categoryId: string | null,
  limit = 3,
): Promise<CatalogItem[]> {
  const conditions = [
    ...visibleProductConditions(),
    ne(products.id, productId),
  ];

  const sameCategory = categoryId
    ? await db
        .select(productSelection)
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(and(...conditions, eq(products.categoryId, categoryId)))
        .orderBy(asc(products.sortOrder), asc(products.nameEs))
        .limit(limit)
    : [];

  if (sameCategory.length >= limit) return sameCategory.map(toProductItem);

  const exclude = [productId, ...sameCategory.map((row) => row.id)];
  const fill = await db
    .select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions, notInArray(products.id, exclude)))
    .orderBy(asc(products.sortOrder), asc(products.nameEs))
    .limit(limit - sameCategory.length);

  return [...sameCategory, ...fill].map(toProductItem);
}

/** Productos favoritos guardados en el dispositivo, en el orden pedido. */
export async function getProductsByIds(ids: string[]): Promise<CatalogItem[]> {
  if (ids.length === 0) return [];

  const rows = await db
    .select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(inArray(products.id, ids), ...visibleProductConditions()));

  const position = new Map(ids.map((id, index) => [id, index]));
  return rows
    .sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0))
    .map(toProductItem);
}

export type ProductDetail = {
  item: CatalogItem;
  categoryId: string | null;
  category: Category | null;
  variants: {
    id: string;
    name: { es: string; en: string };
    priceDeltaCents: number;
    isDefault: boolean;
  }[];
  groups: {
    id: string;
    name: { es: string; en: string };
    minSelect: number;
    maxSelect: number;
    isRequired: boolean;
    options: {
      id: string;
      name: { es: string; en: string };
      priceDeltaCents: number;
    }[];
  }[];
};

/** Producto público con sus variantes y grupos de modificadores. */
export async function getProductBySlug(
  slug: string,
): Promise<ProductDetail | null> {
  const [row] = await db
    .select({
      ...productSelection,
      categoryNameEs: categories.nameEs,
      categoryNameEn: categories.nameEn,
      categoryIcon: categories.icon,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(
      and(
        eq(products.slug, slug),
        eq(products.isActive, true),
        eq(products.isAvailable, true),
        or(isNull(categories.id), eq(categories.isActive, true)),
      ),
    )
    .limit(1);

  if (!row) return null;

  const [variantRows, groupRows] = await Promise.all([
    db
      .select({
        id: productVariants.id,
        nameEs: productVariants.nameEs,
        nameEn: productVariants.nameEn,
        priceDeltaCents: productVariants.priceDeltaCents,
        isDefault: productVariants.isDefault,
      })
      .from(productVariants)
      .where(eq(productVariants.productId, row.id))
      .orderBy(asc(productVariants.sortOrder)),

    db
      .select({
        id: modifierGroups.id,
        nameEs: modifierGroups.nameEs,
        nameEn: modifierGroups.nameEn,
        minSelect: modifierGroups.minSelect,
        maxSelect: modifierGroups.maxSelect,
        isRequired: modifierGroups.isRequired,
      })
      .from(productModifierGroups)
      .innerJoin(
        modifierGroups,
        eq(productModifierGroups.groupId, modifierGroups.id),
      )
      .where(eq(productModifierGroups.productId, row.id))
      .orderBy(asc(productModifierGroups.sortOrder)),
  ]);

  const optionRows = groupRows.length
    ? await db
        .select({
          id: modifiers.id,
          groupId: modifiers.groupId,
          nameEs: modifiers.nameEs,
          nameEn: modifiers.nameEn,
          priceDeltaCents: modifiers.priceDeltaCents,
        })
        .from(modifiers)
        .where(
          and(
            inArray(
              modifiers.groupId,
              groupRows.map((group) => group.id),
            ),
            eq(modifiers.isAvailable, true),
          ),
        )
        .orderBy(asc(modifiers.sortOrder))
    : [];

  return {
    item: toProductItem(row),
    categoryId: row.categoryId,
    category:
      row.categorySlug && row.categoryNameEs && row.categoryNameEn
        ? {
            slug: row.categorySlug,
            name: { es: row.categoryNameEs, en: row.categoryNameEn },
            icon: row.categoryIcon,
          }
        : null,
    variants: variantRows.map((variant) => ({
      id: variant.id,
      name: { es: variant.nameEs, en: variant.nameEn },
      priceDeltaCents: variant.priceDeltaCents,
      isDefault: variant.isDefault,
    })),
    groups: groupRows.map((group) => ({
      id: group.id,
      name: { es: group.nameEs, en: group.nameEn },
      minSelect: group.minSelect,
      maxSelect: group.maxSelect,
      isRequired: group.isRequired,
      options: optionRows
        .filter((option) => option.groupId === group.id)
        .map((option) => ({
          id: option.id,
          name: { es: option.nameEs, en: option.nameEn },
          priceDeltaCents: option.priceDeltaCents,
        })),
    })),
  };
}

export type HouseCombo = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  description: { es: string; en: string };
  priceUsdCents: number;
  imageUrl: string | null;
  tint: string;
  monogram: string;
};

export type ComboBuilderSlot = {
  id: string;
  label: { es: string; en: string };
  minSelect: number;
  maxSelect: number;
  options: {
    id: string;
    name: { es: string; en: string };
    priceDeltaCents: number;
  }[];
};

export type ComboBuilderData = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  description: { es: string; en: string };
  priceUsdCents: number;
  imageUrl: string | null;
  tint: string;
  monogram: string;
  slots: ComboBuilderSlot[];
};

export type CombosPage = {
  house: HouseCombo[];
  builders: ComboBuilderData[];
};

/** Combos activos: los de la casa y los que el cliente arma por espacios. */
export async function getCombosPage(): Promise<CombosPage> {
  const rows = await db
    .select({
      id: combos.id,
      slug: combos.slug,
      kind: combos.kind,
      nameEs: combos.nameEs,
      nameEn: combos.nameEn,
      descriptionEs: combos.descriptionEs,
      descriptionEn: combos.descriptionEn,
      priceUsdCents: combos.priceUsdCents,
      imageUrl: combos.imageUrl,
    })
    .from(combos)
    .where(and(eq(combos.isActive, true), eq(combos.isAvailable, true)))
    .orderBy(asc(combos.sortOrder));

  const builderIds = rows
    .filter((row) => row.kind === "builder")
    .map((row) => row.id);

  const slotRows = builderIds.length
    ? await db
        .select({
          id: comboSlots.id,
          comboId: comboSlots.comboId,
          labelEs: comboSlots.labelEs,
          labelEn: comboSlots.labelEn,
          minSelect: comboSlots.minSelect,
          maxSelect: comboSlots.maxSelect,
        })
        .from(comboSlots)
        .where(inArray(comboSlots.comboId, builderIds))
        .orderBy(asc(comboSlots.sortOrder))
    : [];

  const optionRows = slotRows.length
    ? await db
        .select({
          id: comboSlotOptions.id,
          slotId: comboSlotOptions.slotId,
          priceDeltaCents: comboSlotOptions.priceDeltaCents,
          productNameEs: products.nameEs,
          productNameEn: products.nameEn,
          variantNameEs: productVariants.nameEs,
          variantNameEn: productVariants.nameEn,
        })
        .from(comboSlotOptions)
        .innerJoin(products, eq(comboSlotOptions.productId, products.id))
        .leftJoin(
          productVariants,
          eq(comboSlotOptions.variantId, productVariants.id),
        )
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(
          and(
            inArray(
              comboSlotOptions.slotId,
              slotRows.map((slot) => slot.id),
            ),
            eq(products.isActive, true),
            eq(products.isAvailable, true),
            or(isNull(categories.id), eq(categories.isActive, true)),
          ),
        )
    : [];

  return {
    house: rows
      .filter((row) => row.kind === "house")
      .map((row) => ({
        id: row.id,
        slug: row.slug,
        name: { es: row.nameEs, en: row.nameEn },
        description: {
          es: row.descriptionEs ?? "",
          en: row.descriptionEn ?? "",
        },
        priceUsdCents: row.priceUsdCents,
        imageUrl: row.imageUrl,
        tint: tintFor(row.slug),
        monogram: monogram(row.nameEs),
      })),
    builders: rows
      .filter((row) => row.kind === "builder")
      .map((row) => ({
        id: row.id,
        slug: row.slug,
        name: { es: row.nameEs, en: row.nameEn },
        description: {
          es: row.descriptionEs ?? "",
          en: row.descriptionEn ?? "",
        },
        priceUsdCents: row.priceUsdCents,
        imageUrl: row.imageUrl,
        tint: tintFor(row.slug),
        monogram: monogram(row.nameEs),
        slots: slotRows
          .filter((slot) => slot.comboId === row.id)
          .map((slot) => ({
            id: slot.id,
            label: { es: slot.labelEs, en: slot.labelEn },
            minSelect: slot.minSelect,
            maxSelect: slot.maxSelect,
            options: optionRows
              .filter((option) => option.slotId === slot.id)
              .map((option) => ({
                id: option.id,
                name: {
                  es: option.variantNameEs
                    ? `${option.productNameEs} · ${option.variantNameEs}`
                    : option.productNameEs,
                  en: option.variantNameEn
                    ? `${option.productNameEn} · ${option.variantNameEn}`
                    : option.productNameEn,
                },
                priceDeltaCents: option.priceDeltaCents,
              })),
          })),
      })),
  };
}

export async function getStorefront() {
  const [productItems, comboRows, categoryList, zoneList, rates] =
    await Promise.all([
      getCatalog(),

      db
        .select({
          id: combos.id,
          slug: combos.slug,
          nameEs: combos.nameEs,
          nameEn: combos.nameEn,
          descriptionEs: combos.descriptionEs,
          descriptionEn: combos.descriptionEn,
          priceUsdCents: combos.priceUsdCents,
          imageUrl: combos.imageUrl,
        })
        .from(combos)
        .where(
          and(
            eq(combos.isActive, true),
            eq(combos.isAvailable, true),
            eq(combos.kind, "house"),
          ),
        )
        .orderBy(asc(combos.sortOrder)),

      getCategories(),
      getZones(),
      getFxRates(),
    ]);

  const combosItems: CatalogItem[] = comboRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    description: { es: row.descriptionEs ?? "", en: row.descriptionEn ?? "" },
    priceUsdCents: row.priceUsdCents,
    imageUrl: row.imageUrl,
    categorySlug: null,
    kind: "combo",
    tint: tintFor(row.slug),
    monogram: monogram(row.nameEs),
  }));

  return {
    products: productItems,
    combos: combosItems,
    categories: categoryList,
    zones: zoneList,
    rates,
  };
}

/* -------------------------------------------------------------------------- */
/* Checkout                                                                   */
/* -------------------------------------------------------------------------- */

export type CheckoutZone = { id: string; name: string; feeUsdCents: number };

export type CheckoutSlot = {
  id: string;
  date: string;
  start: string;
  end: string;
  remaining: number;
};

export type CheckoutMethod = {
  id: string;
  code: string;
  currency: string;
  provider: string;
  labelEs: string;
  labelEn: string;
  requiresProof: boolean;
};

export type CheckoutOptions = {
  zones: CheckoutZone[];
  slots: CheckoutSlot[];
  methods: CheckoutMethod[];
  rates: Record<string, number>;
};

/** Todo lo que necesita el checkout: zonas, franjas con cupo y medios de pago. */
export async function getCheckoutOptions(): Promise<CheckoutOptions> {
  const now = havanaNow();
  const nowInstant = new Date();

  const [zoneRows, slotRows, methodRows, rates] = await Promise.all([
    db
      .select({
        id: zones.id,
        name: zones.name,
        feeUsdCents: zones.feeUsdCents,
      })
      .from(zones)
      .where(eq(zones.isActive, true))
      .orderBy(asc(zones.sortOrder)),

    db
      .select({
        id: deliverySlots.id,
        date: deliverySlots.deliveryDate,
        start: deliverySlots.startTime,
        end: deliverySlots.endTime,
        capacity: deliverySlots.capacity,
        cutoffAt: deliverySlots.cutoffAt,
      })
      .from(deliverySlots)
      .where(
        and(
          eq(deliverySlots.isActive, true),
          gte(deliverySlots.deliveryDate, now.date),
        ),
      )
      .orderBy(asc(deliverySlots.deliveryDate), asc(deliverySlots.startTime))
      .limit(60),

    db
      .select({
        id: paymentMethods.id,
        code: paymentMethods.code,
        currency: paymentMethods.currency,
        provider: paymentMethods.provider,
        labelEs: paymentMethods.labelEs,
        labelEn: paymentMethods.labelEn,
        requiresProof: paymentMethods.requiresProof,
      })
      .from(paymentMethods)
      .where(eq(paymentMethods.isActive, true))
      .orderBy(asc(paymentMethods.sortOrder)),

    getFxRates(),
  ]);

  const slotIds = slotRows.map((slot) => slot.id);
  const takenRows = slotIds.length
    ? await db
        .select({
          slotId: orders.slotId,
          count: sql<number>`count(*)::int`,
        })
        .from(orders)
        .where(
          and(
            inArray(orders.slotId, slotIds),
            notInArray(orders.status, ["cancelled", "rejected"]),
          ),
        )
        .groupBy(orders.slotId)
    : [];

  const taken = new Map(
    takenRows.map((row) => [row.slotId, Number(row.count)]),
  );

  const slots: CheckoutSlot[] = slotRows
    .filter((slot) => {
      // Una franja de hoy ya empezada o terminada no se ofrece. `cutoffAt`
      // permite cerrarla antes o mantenerla abierta si el admin lo define.
      if (slot.date < now.date) return false;
      if (slot.date === now.date && slot.end.slice(0, 5) <= now.time) {
        return false;
      }
      if (slot.date > now.date) return true;
      if (slot.cutoffAt && slot.cutoffAt > nowInstant) return true;
      return slot.start.slice(0, 5) > now.time;
    })
    .map((slot) => ({
      id: slot.id,
      date: slot.date,
      start: slot.start,
      end: slot.end,
      remaining: Math.max(0, slot.capacity - (taken.get(slot.id) ?? 0)),
    }))
    .filter((slot) => slot.remaining > 0);

  return {
    zones: zoneRows,
    slots,
    methods: methodRows,
    rates,
  };
}

export type OrderView = {
  id: string;
  code: string;
  status: (typeof orders.$inferSelect)["status"];
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string | null;
  buyerCountry: string | null;
  recipientName: string;
  recipientPhone: string;
  addressLine: string;
  addressReference: string | null;
  notes: string | null;
  lat: number | null;
  lng: number | null;
  subtotalUsdCents: number;
  deliveryFeeUsdCents: number;
  totalUsdCents: number;
  displayCurrency: string;
  fxRateUsed: string;
  createdAt: Date;
  zoneName: string | null;
  slotDate: string | null;
  slotStart: string | null;
  slotEnd: string | null;
  items: {
    id: string;
    productId: string | null;
    comboId: string | null;
    variantId: string | null;
    productSlug: string | null;
    productNameEs: string | null;
    productNameEn: string | null;
    productImageUrl: string | null;
    comboSlug: string | null;
    comboNameEs: string | null;
    comboNameEn: string | null;
    comboImageUrl: string | null;
    nameSnapshot: string;
    unitPriceUsdCents: number;
    quantity: number;
    lineTotalUsdCents: number;
    modifiers: unknown;
    comboSelection: unknown;
  }[];
  payment: {
    id: string;
    reference: string | null;
    proofUrl: string | null;
    txHash: string | null;
    rejectionReason: string | null;
    reviewedAt: Date | null;
    amount: string;
    currency: string;
    status: (typeof payments.$inferSelect)["status"];
    requiresProof: boolean;
    methodCode: string;
    instructionsEs: string | null;
    instructionsEn: string | null;
    accountData: unknown;
    labelEs: string;
    labelEn: string;
  } | null;
};

export type CustomerOrderSummary = {
  id: string;
  code: string;
  status: (typeof orders.$inferSelect)["status"];
  recipientName: string;
  totalUsdCents: number;
  createdAt: Date;
  itemCount: number;
};

/** Historial de pedidos de una cuenta, del más reciente al más antiguo. */
export async function getCustomerOrders(
  profileId: string,
): Promise<CustomerOrderSummary[]> {
  const rows = await db
    .select({
      id: orders.id,
      code: orders.code,
      status: orders.status,
      recipientName: orders.recipientName,
      totalUsdCents: orders.totalUsdCents,
      createdAt: orders.createdAt,
      itemCount: sql<number>`count(${orderItems.id})::int`,
    })
    .from(orders)
    .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(eq(orders.profileId, profileId))
    .groupBy(
      orders.id,
      orders.code,
      orders.status,
      orders.recipientName,
      orders.totalUsdCents,
      orders.createdAt,
    )
    .orderBy(desc(orders.createdAt));

  return rows.map((row) => ({
    ...row,
    itemCount: Number(row.itemCount),
  }));
}

/** Pedido por id (uuid no adivinable) con los datos que ve el cliente. */
export async function getOrderById(id: string): Promise<OrderView | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return null;
  }

  const [row] = await db
    .select({
      id: orders.id,
      code: orders.code,
      status: orders.status,
      buyerName: orders.buyerName,
      buyerEmail: orders.buyerEmail,
      buyerPhone: orders.buyerPhone,
      buyerCountry: orders.buyerCountry,
      recipientName: orders.recipientName,
      recipientPhone: orders.recipientPhone,
      addressLine: orders.addressLine,
      addressReference: orders.addressReference,
      notes: orders.notes,
      lat: orders.deliveryLat,
      lng: orders.deliveryLng,
      subtotalUsdCents: orders.subtotalUsdCents,
      deliveryFeeUsdCents: orders.deliveryFeeUsdCents,
      totalUsdCents: orders.totalUsdCents,
      displayCurrency: orders.displayCurrency,
      fxRateUsed: orders.fxRateUsed,
      createdAt: orders.createdAt,
      zoneName: zones.name,
      slotDate: deliverySlots.deliveryDate,
      slotStart: deliverySlots.startTime,
      slotEnd: deliverySlots.endTime,
    })
    .from(orders)
    .leftJoin(zones, eq(orders.zoneId, zones.id))
    .leftJoin(deliverySlots, eq(orders.slotId, deliverySlots.id))
    .where(eq(orders.id, id))
    .limit(1);

  if (!row) return null;

  const [itemRows, paymentRows] = await Promise.all([
    db
      .select({
        id: orderItems.id,
        productId: orderItems.productId,
        comboId: orderItems.comboId,
        variantId: orderItems.variantId,
        productSlug: products.slug,
        productNameEs: products.nameEs,
        productNameEn: products.nameEn,
        productImageUrl: products.imageUrl,
        comboSlug: combos.slug,
        comboNameEs: combos.nameEs,
        comboNameEn: combos.nameEn,
        comboImageUrl: combos.imageUrl,
        nameSnapshot: orderItems.nameSnapshot,
        unitPriceUsdCents: orderItems.unitPriceUsdCents,
        quantity: orderItems.quantity,
        lineTotalUsdCents: orderItems.lineTotalUsdCents,
        modifiers: orderItems.modifiers,
        comboSelection: orderItems.comboSelection,
      })
      .from(orderItems)
      .leftJoin(products, eq(products.id, orderItems.productId))
      .leftJoin(combos, eq(combos.id, orderItems.comboId))
      .where(eq(orderItems.orderId, id)),

    db
      .select({
        id: payments.id,
        reference: payments.reference,
        proofUrl: payments.proofUrl,
        txHash: payments.txHash,
        rejectionReason: payments.rejectionReason,
        reviewedAt: payments.reviewedAt,
        amount: payments.amount,
        currency: payments.currency,
        status: payments.status,
        requiresProof: paymentMethods.requiresProof,
        methodCode: paymentMethods.code,
        instructionsEs: paymentMethods.instructionsEs,
        instructionsEn: paymentMethods.instructionsEn,
        accountData: paymentMethods.accountData,
        labelEs: paymentMethods.labelEs,
        labelEn: paymentMethods.labelEn,
      })
      .from(payments)
      .innerJoin(paymentMethods, eq(payments.methodId, paymentMethods.id))
      .where(eq(payments.orderId, id))
      .limit(1),
  ]);

  return {
    ...row,
    lat: row.lat === null ? null : Number(row.lat),
    lng: row.lng === null ? null : Number(row.lng),
    items: itemRows,
    payment: paymentRows[0] ?? null,
  };
}
