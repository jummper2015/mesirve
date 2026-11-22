import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  or,
  type SQL,
} from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import {
  categories,
  combos,
  comboSlotOptions,
  comboSlots,
  fxRates,
  modifierGroups,
  modifiers,
  productModifierGroups,
  products,
  productVariants,
  zones,
} from "@/db/schema";
import type { CatalogItem, Category, Zone } from "./catalog";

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
  categorySlug: string | null;
};

function toProductItem(row: ProductRow): CatalogItem {
  return {
    id: row.id,
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    description: { es: row.descriptionEs ?? "", en: row.descriptionEn ?? "" },
    priceUsdCents: row.priceUsdCents,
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
    .orderBy(desc(fxRates.effectiveOn));

  const rates: Record<string, number> = { USD: 1 };
  for (const row of rows) {
    if (!(row.quote in rates)) {
      rates[row.quote] = Number(row.rate);
    }
  }
  return rates;
});

export const getCategories = cache(async (): Promise<Category[]> => {
  const rows = await db
    .select({
      slug: categories.slug,
      nameEs: categories.nameEs,
      nameEn: categories.nameEn,
    })
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder));

  return rows.map((row) => ({
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
  }));
});

/** Productos disponibles, con filtro opcional por categoría y búsqueda. */
export async function getCatalog(
  filters: { query?: string; category?: string } = {},
): Promise<CatalogItem[]> {
  const conditions: SQL[] = [
    eq(products.isActive, true),
    eq(products.isAvailable, true),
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

export type ProductDetail = {
  item: CatalogItem;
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
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(
      and(
        eq(products.slug, slug),
        eq(products.isActive, true),
        eq(products.isAvailable, true),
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
    category:
      row.categorySlug && row.categoryNameEs && row.categoryNameEn
        ? {
            slug: row.categorySlug,
            name: { es: row.categoryNameEs, en: row.categoryNameEn },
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
        .where(
          and(
            inArray(
              comboSlotOptions.slotId,
              slotRows.map((slot) => slot.id),
            ),
            eq(products.isActive, true),
            eq(products.isAvailable, true),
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
  const [productItems, comboRows, categoryList, zoneRows, rates] =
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

      db
        .select({
          id: zones.id,
          name: zones.name,
          feeUsdCents: zones.feeUsdCents,
        })
        .from(zones)
        .where(eq(zones.isActive, true))
        .orderBy(asc(zones.sortOrder)),

      getFxRates(),
    ]);

  const combosItems: CatalogItem[] = comboRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    description: { es: row.descriptionEs ?? "", en: row.descriptionEn ?? "" },
    priceUsdCents: row.priceUsdCents,
    categorySlug: null,
    kind: "combo",
    tint: tintFor(row.slug),
    monogram: monogram(row.nameEs),
  }));

  const zoneList: Zone[] = zoneRows;

  return {
    products: productItems,
    combos: combosItems,
    categories: categoryList,
    zones: zoneList,
    rates,
  };
}
