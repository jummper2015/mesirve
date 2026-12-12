import {
  and,
  asc,
  avg,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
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
  comboItems,
  combos,
  comboSlotOptions,
  comboSlots,
  currencies,
  deliverySlots,
  fxRates,
  modifierGroups,
  modifiers,
  offerProducts,
  offers,
  orderItems,
  orders,
  paymentMethods,
  payments,
  productModifierGroups,
  productPackaging,
  products,
  productVariants,
  profiles,
  reviews,
  zones,
} from "@/db/schema";
import type { CatalogItem, Category, CategoryDetail, Zone } from "./catalog";
import { getComboSettings } from "./admin-combos";
import { havanaNow, havanaToday } from "./havana";
import {
  offerPriceCents,
  pickBestOffer,
  type ActiveOfferPrice,
  type OfferRule,
} from "./offers";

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

export type ActiveOfferMap = Map<string, ActiveOfferPrice>;

/**
 * Ofertas activas por producto, con el mejor precio vigente. Se cachea por
 * petición para no repetir la consulta en home, catálogo y fichas.
 */
export const getActiveOfferMap = cache(async (): Promise<ActiveOfferMap> => {
  const today = havanaToday();
  const rows = await db
    .select({
      productId: offerProducts.productId,
      priceUsdCents: products.priceUsdCents,
      id: offers.id,
      discountKind: offers.discountKind,
      discountValue: offers.discountValue,
      bonusPoints: offers.bonusPoints,
      startsOn: offers.startsOn,
      endsOn: offers.endsOn,
      isActive: offers.isActive,
    })
    .from(offerProducts)
    .innerJoin(offers, eq(offers.id, offerProducts.offerId))
    .innerJoin(products, eq(products.id, offerProducts.productId))
    .where(
      and(
        eq(offers.isActive, true),
        lte(offers.startsOn, today),
        gte(offers.endsOn, today),
        eq(products.isActive, true),
        eq(products.isAvailable, true),
      ),
    );

  const byProduct = new Map<
    string,
    { priceUsdCents: number; rules: OfferRule[] }
  >();

  for (const row of rows) {
    const current = byProduct.get(row.productId);
    if (current) {
      current.rules.push(row);
    } else {
      byProduct.set(row.productId, {
        priceUsdCents: row.priceUsdCents,
        rules: [row],
      });
    }
  }

  const result: ActiveOfferMap = new Map();
  for (const [productId, entry] of byProduct) {
    const best = pickBestOffer(entry.priceUsdCents, entry.rules, today);
    if (best) result.set(productId, best);
  }

  return result;
});

/** Aplica el precio de oferta vigente a un producto. */
export function applyOfferPrice(
  item: CatalogItem,
  activeOffers: ActiveOfferMap,
): CatalogItem {
  if (item.kind !== "product") return item;
  const active = activeOffers.get(item.id);
  if (!active) return item;

  return {
    ...item,
    priceUsdCents: active.priceCents,
    compareAtPriceUsdCents: active.priceCents + active.discountCents,
  };
}

/** Aplica el precio de oferta vigente a una lista de productos. */
export function withOfferPrices(
  items: CatalogItem[],
  activeOffers: ActiveOfferMap,
): CatalogItem[] {
  if (activeOffers.size === 0) return items;
  return items.map((item) => applyOfferPrice(item, activeOffers));
}

export type OfferProductView = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  regularPriceUsdCents: number;
  priceUsdCents: number;
  imageUrl: string | null;
  categoryName: string | null;
  tint: string;
  monogram: string;
};

export type OfferView = {
  id: string;
  slug: string;
  title: { es: string; en: string };
  description: { es: string; en: string };
  discountKind: "percent" | "fixed";
  discountValue: number;
  bonusPoints: number;
  startsOn: string;
  endsOn: string;
  products: OfferProductView[];
};

/** Ofertas vigentes con sus productos, listas para `/ofertas` y el home. */
export async function getActiveOffers(): Promise<OfferView[]> {
  const today = havanaToday();
  const rows = await db
    .select({
      offerId: offers.id,
      slug: offers.slug,
      titleEs: offers.titleEs,
      titleEn: offers.titleEn,
      descriptionEs: offers.descriptionEs,
      descriptionEn: offers.descriptionEn,
      discountKind: offers.discountKind,
      discountValue: offers.discountValue,
      bonusPoints: offers.bonusPoints,
      startsOn: offers.startsOn,
      endsOn: offers.endsOn,
      productId: products.id,
      productSlug: products.slug,
      productNameEs: products.nameEs,
      productNameEn: products.nameEn,
      priceUsdCents: products.priceUsdCents,
      imageUrl: products.imageUrl,
      categoryName: categories.nameEs,
    })
    .from(offers)
    .innerJoin(offerProducts, eq(offerProducts.offerId, offers.id))
    .innerJoin(products, eq(products.id, offerProducts.productId))
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(
      and(
        eq(offers.isActive, true),
        lte(offers.startsOn, today),
        gte(offers.endsOn, today),
        eq(products.isActive, true),
        eq(products.isAvailable, true),
        or(isNull(categories.id), eq(categories.isActive, true)),
      ),
    )
    .orderBy(asc(offers.sortOrder), asc(offers.endsOn), asc(products.nameEs));

  const rulesByProduct = new Map<
    string,
    { priceUsdCents: number; rules: OfferRule[] }
  >();
  for (const row of rows) {
    const rule: OfferRule = {
      id: row.offerId,
      discountKind: row.discountKind,
      discountValue: row.discountValue,
      bonusPoints: row.bonusPoints,
      startsOn: row.startsOn,
      endsOn: row.endsOn,
      isActive: true,
    };
    const current = rulesByProduct.get(row.productId);
    if (current) current.rules.push(rule);
    else
      rulesByProduct.set(row.productId, {
        priceUsdCents: row.priceUsdCents,
        rules: [rule],
      });
  }

  const bestOfferByProduct = new Map<string, string>();
  for (const [productId, entry] of rulesByProduct) {
    const best = pickBestOffer(entry.priceUsdCents, entry.rules, today);
    if (best) bestOfferByProduct.set(productId, best.offerId);
  }

  const byOffer = new Map<string, OfferView>();

  for (const row of rows) {
    // Si dos ofertas se solapan, la ficha pública muestra solo la que
    // realmente se cobra: menor precio y, en empate, más puntos.
    if (bestOfferByProduct.get(row.productId) !== row.offerId) continue;

    let offer = byOffer.get(row.offerId);
    if (!offer) {
      offer = {
        id: row.offerId,
        slug: row.slug,
        title: { es: row.titleEs, en: row.titleEn },
        description: {
          es: row.descriptionEs ?? "",
          en: row.descriptionEn ?? "",
        },
        discountKind: row.discountKind,
        discountValue: row.discountValue,
        bonusPoints: row.bonusPoints,
        startsOn: row.startsOn,
        endsOn: row.endsOn,
        products: [],
      };
      byOffer.set(row.offerId, offer);
    }

    offer.products.push({
      id: row.productId,
      slug: row.productSlug,
      name: { es: row.productNameEs, en: row.productNameEn },
      regularPriceUsdCents: row.priceUsdCents,
      priceUsdCents: offerPriceCents(
        row.priceUsdCents,
        row.discountKind,
        row.discountValue,
      ),
      imageUrl: row.imageUrl,
      categoryName: row.categoryName,
      tint: tintFor(row.productSlug),
      monogram: monogram(row.productNameEs),
    });
  }

  return [...byOffer.values()];
}

/** Añade la media y el número de reseñas visibles a los productos. */
async function attachReviewStats(
  items: CatalogItem[],
): Promise<CatalogItem[]> {
  const productIds = items
    .filter((item) => item.kind === "product")
    .map((item) => item.id);

  if (productIds.length === 0) return items;

  const rows = await db
    .select({
      productId: reviews.productId,
      average: avg(reviews.rating),
      total: count(reviews.id),
    })
    .from(reviews)
    .where(
      and(
        inArray(reviews.productId, productIds),
        eq(reviews.isVisible, true),
      ),
    )
    .groupBy(reviews.productId);

  const stats = new Map(
    rows.map((row) => [
      row.productId,
      {
        ratingAverage: row.average === null ? null : Number(row.average),
        reviewCount: Number(row.total),
      },
    ]),
  );

  return items.map((item) => {
    const review = stats.get(item.id);
    return review ? { ...item, ...review } : item;
  });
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

export type FxRateCard = {
  code: string;
  symbol: string;
  decimals: number;
  rate: number;
  effectiveOn: string;
};

/** Tasas vigentes para mostrar en la portada, solo monedas activas. */
export const getFxRateCards = cache(async (): Promise<FxRateCard[]> => {
  const rows = await db
    .select({
      code: currencies.code,
      symbol: currencies.symbol,
      decimals: currencies.decimals,
      rate: fxRates.rate,
      effectiveOn: fxRates.effectiveOn,
    })
    .from(fxRates)
    .innerJoin(currencies, eq(currencies.code, fxRates.quote))
    .where(
      and(
        eq(currencies.isActive, true),
        lte(fxRates.effectiveOn, havanaToday()),
      ),
    )
    .orderBy(desc(fxRates.effectiveOn), asc(currencies.code));

  const seen = new Set<string>();
  const cards: FxRateCard[] = [];

  for (const row of rows) {
    if (row.code === "USD" || seen.has(row.code)) continue;
    seen.add(row.code);
    cards.push({
      code: row.code,
      symbol: row.symbol,
      decimals: row.decimals,
      rate: Number(row.rate),
      effectiveOn: row.effectiveOn,
    });
  }

  return cards;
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
      productCount: count(products.id),
    })
    .from(categories)
    .leftJoin(
      products,
      and(
        eq(products.categoryId, categories.id),
        eq(products.isActive, true),
        eq(products.isAvailable, true),
      ),
    )
    .where(eq(categories.isActive, true))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder));

  return rows.map((row) => ({
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    icon: row.icon,
    productCount: Number(row.productCount),
  }));
});

/** Categoría pública con portada, descripción, conteo y reseñas agregadas. */
export async function getCategoryBySlug(
  slug: string,
): Promise<CategoryDetail | null> {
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
    })
    .from(categories)
    .where(and(eq(categories.slug, slug), eq(categories.isActive, true)))
    .limit(1);

  if (!row) return null;

  const [firstImageRows, [productCount], [reviewStats]] = await Promise.all([
    db
      .select({ imageUrl: products.imageUrl })
      .from(products)
      .where(
        and(
          eq(products.categoryId, row.id),
          eq(products.isActive, true),
          eq(products.isAvailable, true),
          isNotNull(products.imageUrl),
        ),
      )
      .orderBy(asc(products.sortOrder), asc(products.nameEs))
      .limit(1),
    db
      .select({ value: count(products.id) })
      .from(products)
      .where(
        and(
          eq(products.categoryId, row.id),
          eq(products.isActive, true),
          eq(products.isAvailable, true),
        ),
      ),
    db
      .select({
        average: avg(reviews.rating),
        total: count(reviews.id),
      })
      .from(reviews)
      .innerJoin(products, eq(reviews.productId, products.id))
      .where(
        and(
          eq(products.categoryId, row.id),
          eq(products.isActive, true),
          eq(products.isAvailable, true),
          eq(reviews.isVisible, true),
        ),
      ),
  ]);

  return {
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    description: { es: row.descriptionEs ?? "", en: row.descriptionEn ?? "" },
    // Si la categoría aún no tiene portada propia, usamos la primera foto
    // disponible del catálogo para que el hero nunca quede vacío.
    coverImageUrl: row.coverImageUrl ?? firstImageRows[0]?.imageUrl ?? null,
    icon: row.icon,
    productCount: Number(productCount?.value ?? 0),
    ratingAverage:
      reviewStats?.average === null || reviewStats?.average === undefined
        ? null
        : Number(reviewStats.average),
    reviewCount: Number(reviewStats?.total ?? 0),
  };
}

function catalogConditions(filters: {
  query?: string;
  category?: string;
}): SQL[] {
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

  return conditions;
}

/** Productos disponibles, con filtro opcional por categoría y búsqueda. */
export async function getCatalog(
  filters: { query?: string; category?: string } = {},
): Promise<CatalogItem[]> {
  const conditions = catalogConditions(filters);

  const rows = await db
    .select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(asc(products.sortOrder), asc(products.nameEs));

  const [items, activeOffers] = await Promise.all([
    Promise.resolve(rows.map(toProductItem)),
    getActiveOfferMap(),
  ]);

  return attachReviewStats(withOfferPrices(items, activeOffers));
}

export type CatalogPage = {
  items: CatalogItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

/** Página del catálogo, calculada en la base de datos. */
export async function getCatalogPage(
  filters: {
    query?: string;
    category?: string;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<CatalogPage> {
  const pageSize = Math.min(Math.max(Math.trunc(filters.pageSize ?? 24), 1), 60);
  const requestedPage = Math.max(Math.trunc(filters.page ?? 1), 1);
  const conditions = catalogConditions(filters);

  const [countRow] = await db
    .select({ total: count(products.id) })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions));

  const total = Number(countRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const rows = await db
    .select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(asc(products.sortOrder), asc(products.nameEs))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const activeOffers = await getActiveOfferMap();
  const items = await attachReviewStats(
    withOfferPrices(rows.map(toProductItem), activeOffers),
  );

  return { items, total, page, pageSize, totalPages };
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

  const activeOffers = await getActiveOfferMap();

  if (sameCategory.length >= limit) {
    return attachReviewStats(
      withOfferPrices(sameCategory.map(toProductItem), activeOffers),
    );
  }

  const exclude = [productId, ...sameCategory.map((row) => row.id)];
  const fill = await db
    .select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions, notInArray(products.id, exclude)))
    .orderBy(asc(products.sortOrder), asc(products.nameEs))
    .limit(limit - sameCategory.length);

  return attachReviewStats(
    withOfferPrices([...sameCategory, ...fill].map(toProductItem), activeOffers),
  );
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
  const activeOffers = await getActiveOfferMap();
  return attachReviewStats(
    withOfferPrices(
      rows
        .sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0))
        .map(toProductItem),
      activeOffers,
    ),
  );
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
  packaging: {
    id: string;
    kind: "unit" | "box" | "basket" | "sack" | "tube";
    name: { es: string; en: string };
    unitsPerPack: number;
    priceUsdCents: number;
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

  const [variantRows, groupRows, packagingRows, reviewRows] =
    await Promise.all([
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

    db
      .select({
        id: productPackaging.id,
        kind: productPackaging.kind,
        nameEs: productPackaging.nameEs,
        nameEn: productPackaging.nameEn,
        unitsPerPack: productPackaging.unitsPerPack,
        priceUsdCents: productPackaging.priceUsdCents,
      })
      .from(productPackaging)
      .where(
        and(
          eq(productPackaging.productId, row.id),
          eq(productPackaging.isActive, true),
        ),
      )
      .orderBy(
        asc(productPackaging.sortOrder),
        asc(productPackaging.unitsPerPack),
      ),

    db
      .select({
        average: avg(reviews.rating),
        total: count(reviews.id),
      })
      .from(reviews)
      .where(
        and(
          eq(reviews.productId, row.id),
          eq(reviews.isVisible, true),
        ),
      ),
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

  const reviewStats = reviewRows[0];
  const activeOffers = await getActiveOfferMap();
  const offerItem = applyOfferPrice(toProductItem(row), activeOffers);

  return {
    item: {
      ...offerItem,
      ratingAverage:
        reviewStats?.average === null || reviewStats?.average === undefined
          ? null
          : Number(reviewStats.average),
      reviewCount: Number(reviewStats?.total ?? 0),
    },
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
    packaging: packagingRows.map((packaging) => ({
      id: packaging.id,
      kind: packaging.kind,
      name: { es: packaging.nameEs, en: packaging.nameEn },
      unitsPerPack: packaging.unitsPerPack,
      priceUsdCents: packaging.priceUsdCents,
    })),
  };
}

export type ProductReview = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  authorName: string;
};

/** Reseñas visibles de un producto, de la más reciente a la más antigua. */
export async function getProductReviews(
  productId: string,
  limit = 6,
): Promise<ProductReview[]> {
  const rows = await db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      createdAt: reviews.createdAt,
      authorName: profiles.fullName,
    })
    .from(reviews)
    .innerJoin(profiles, eq(reviews.profileId, profiles.id))
    .where(and(eq(reviews.productId, productId), eq(reviews.isVisible, true)))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    authorName: publicReviewName(row.authorName),
  }));
}

/** No publicamos el apellido completo del comprador en la ficha. */
function publicReviewName(fullName: string | null) {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Cliente MESIRVE";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export type ReviewEligibility = {
  orderId: string;
  review: { rating: number; comment: string | null } | null;
};

/** Un cliente puede reseñar si tiene un pedido entregado con ese producto. */
export async function getReviewEligibility(
  productId: string,
  profileId: string,
): Promise<ReviewEligibility | null> {
  const [row] = await db
    .select({
      orderId: orderItems.orderId,
      rating: reviews.rating,
      comment: reviews.comment,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .leftJoin(
      reviews,
      and(
        eq(reviews.orderId, orderItems.orderId),
        eq(reviews.productId, orderItems.productId),
        eq(reviews.profileId, profileId),
      ),
    )
    .where(
      and(
        eq(orders.profileId, profileId),
        eq(orders.status, "delivered"),
        eq(orderItems.productId, productId),
      ),
    )
    .orderBy(desc(orders.deliveredAt), desc(orders.createdAt))
    .limit(1);

  if (!row) return null;

  return {
    orderId: row.orderId,
    review:
      row.rating === null
        ? null
        : { rating: row.rating, comment: row.comment },
  };
}

export type ComboCatalogProduct = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  priceUsdCents: number;
  imageUrl: string | null;
  categoryName: string | null;
};

export type ComboItemView = {
  productId: string;
  name: { es: string; en: string };
  quantity: number;
  unitPriceUsdCents: number;
};

export type HouseCombo = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  description: { es: string; en: string };
  priceUsdCents: number;
  regularPriceUsdCents: number;
  savingsCents: number;
  allowExtras: boolean;
  maxExtras: number;
  items: ComboItemView[];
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
    productId: string;
    name: { es: string; en: string };
    priceDeltaCents: number;
    productPriceUsdCents: number;
  }[];
};

export type ComboBuilderData = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  description: { es: string; en: string };
  priceUsdCents: number;
  discountBps: number;
  allowExtras: boolean;
  maxExtras: number;
  imageUrl: string | null;
  tint: string;
  monogram: string;
  slots: ComboBuilderSlot[];
};

export type CombosPage = {
  house: HouseCombo[];
  builders: ComboBuilderData[];
  catalog: ComboCatalogProduct[];
  customRules: {
    discountBps: number;
    minProducts: number;
    maxProducts: number;
  };
};

/** Productos visibles que se pueden añadir como extra o dentro de un combo propio. */
export async function getComboCatalogProducts(): Promise<ComboCatalogProduct[]> {
  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      nameEs: products.nameEs,
      nameEn: products.nameEn,
      priceUsdCents: products.priceUsdCents,
      imageUrl: products.imageUrl,
      categoryName: categories.nameEs,
    })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(
      and(
        eq(products.isActive, true),
        eq(products.isAvailable, true),
        or(isNull(categories.id), eq(categories.isActive, true)),
      ),
    )
    .orderBy(asc(categories.sortOrder), asc(products.nameEs));

  const activeOffers = await getActiveOfferMap();

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    priceUsdCents: activeOffers.get(row.id)?.priceCents ?? row.priceUsdCents,
    imageUrl: row.imageUrl,
    categoryName: row.categoryName,
  }));
}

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
      discountBps: combos.discountBps,
      allowExtras: combos.allowExtras,
      maxExtras: combos.maxExtras,
      imageUrl: combos.imageUrl,
    })
    .from(combos)
    .where(and(eq(combos.isActive, true), eq(combos.isAvailable, true)))
    .orderBy(asc(combos.sortOrder));

  const houseIds = rows
    .filter((row) => row.kind === "house")
    .map((row) => row.id);
  const builderIds = rows
    .filter((row) => row.kind === "builder")
    .map((row) => row.id);

  const [houseItemRows, slotRows, catalog, customSettings, activeOffers] =
    await Promise.all([
    houseIds.length
      ? db
          .select({
            comboId: comboItems.comboId,
            productId: products.id,
            quantity: comboItems.quantity,
            nameEs: products.nameEs,
            nameEn: products.nameEn,
            priceUsdCents: products.priceUsdCents,
          })
          .from(comboItems)
          .innerJoin(products, eq(products.id, comboItems.productId))
          .where(inArray(comboItems.comboId, houseIds))
          .orderBy(asc(comboItems.sortOrder), asc(products.nameEs))
      : Promise.resolve([]),

    builderIds.length
      ? db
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
      : Promise.resolve([]),

    getComboCatalogProducts(),
    getComboSettings(),
    getActiveOfferMap(),
  ]);

  const optionRows = slotRows.length
    ? await db
        .select({
          id: comboSlotOptions.id,
          slotId: comboSlotOptions.slotId,
          productId: comboSlotOptions.productId,
          priceDeltaCents: comboSlotOptions.priceDeltaCents,
          productPriceUsdCents: products.priceUsdCents,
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
      .map((row) => {
        const items = houseItemRows
          .filter((item) => item.comboId === row.id)
          .map((item) => ({
            productId: item.productId,
            name: { es: item.nameEs, en: item.nameEn },
            quantity: item.quantity,
            unitPriceUsdCents:
              activeOffers.get(item.productId)?.priceCents ??
              item.priceUsdCents,
          }));
        const regularPriceUsdCents = items.reduce(
          (sum, item) => sum + item.unitPriceUsdCents * item.quantity,
          0,
        );

        return {
          id: row.id,
          slug: row.slug,
          name: { es: row.nameEs, en: row.nameEn },
          description: {
            es: row.descriptionEs ?? "",
            en: row.descriptionEn ?? "",
          },
          priceUsdCents: row.priceUsdCents,
          regularPriceUsdCents,
          savingsCents: Math.max(0, regularPriceUsdCents - row.priceUsdCents),
          allowExtras: row.allowExtras,
          maxExtras: row.maxExtras,
          items,
          imageUrl: row.imageUrl,
          tint: tintFor(row.slug),
          monogram: monogram(row.nameEs),
        };
      }),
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
        discountBps: row.discountBps,
        allowExtras: row.allowExtras,
        maxExtras: row.maxExtras,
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
                productId: option.productId,
                name: {
                  es: option.variantNameEs
                    ? `${option.productNameEs} · ${option.variantNameEs}`
                    : option.productNameEs,
                  en: option.variantNameEn
                    ? `${option.productNameEn} · ${option.variantNameEn}`
                    : option.productNameEn,
                },
                priceDeltaCents: option.priceDeltaCents,
                productPriceUsdCents: option.productPriceUsdCents,
              })),
          })),
      })),
    catalog,
    customRules: {
      discountBps: customSettings.customDiscountBps,
      minProducts: customSettings.customMinProducts,
      maxProducts: customSettings.customMaxProducts,
    },
  };
}

export async function getStorefront() {
  const today = havanaToday();

  const [
    popularRows,
    offerRows,
    comboRows,
    categoryList,
    zoneList,
    rateCards,
    activeOffers,
  ] = await Promise.all([
    // La portada solo necesita una selección, no las 200 filas del catálogo.
    db
      .select(productSelection)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...visibleProductConditions()))
      .orderBy(
        sql`case when ${products.imageUrl} is null then 1 else 0 end`,
        asc(products.sortOrder),
        asc(products.nameEs),
      )
      .limit(8),

    // Los productos con oferta vigente; luego nos quedamos con las 4 mejores
    // ofertas ya resueltas por `getActiveOfferMap`.
    db
      .select(productSelection)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .innerJoin(offerProducts, eq(offerProducts.productId, products.id))
      .innerJoin(offers, eq(offers.id, offerProducts.offerId))
      .where(
        and(
          ...visibleProductConditions(),
          eq(offers.isActive, true),
          lte(offers.startsOn, today),
          gte(offers.endsOn, today),
        ),
      )
      .orderBy(asc(offers.sortOrder), asc(offers.endsOn), asc(products.nameEs))
      .limit(24),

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
    getFxRateCards(),
    getActiveOfferMap(),
  ]);

  const popularItems = withOfferPrices(
    popularRows.map(toProductItem),
    activeOffers,
  );
  const uniqueOfferItems = [
    ...new Map(
      offerRows
        .map(toProductItem)
        .filter((item) => activeOffers.has(item.id))
        .map((item) => [item.id, item]),
    ).values(),
  ].slice(0, 4);
  const offerItems = withOfferPrices(uniqueOfferItems, activeOffers);
  const withStats = await attachReviewStats([...popularItems, ...offerItems]);
  const popularProducts = withStats.slice(0, popularItems.length);
  const homeOfferItems = withStats.slice(popularItems.length);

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
    popularProducts,
    offerProducts: homeOfferItems,
    combos: combosItems,
    categories: categoryList,
    zones: zoneList,
    rateCards,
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
  discountUsdCents: number;
  couponCode: string | null;
  pointsRedeemed: number;
  bonusPoints: number;
  welcomeBonusUsdCents: number;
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
    packagingId: string | null;
    packagingNameSnapshot: string | null;
    packagingUnits: number | null;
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
      discountUsdCents: orders.discountUsdCents,
      couponCode: orders.couponCode,
      pointsRedeemed: orders.pointsRedeemed,
      bonusPoints: orders.bonusPoints,
      welcomeBonusUsdCents: orders.welcomeBonusUsdCents,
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
        packagingId: orderItems.packagingId,
        packagingNameSnapshot: orderItems.packagingNameSnapshot,
        packagingUnits: orderItems.packagingUnits,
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
