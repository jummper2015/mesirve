import { and, asc, desc, eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { categories, combos, fxRates, products, zones } from "@/db/schema";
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

export async function getStorefront() {
  const [productRows, comboRows, categoryRows, zoneRows, rates] = await Promise.all([
    db
      .select({
        id: products.id,
        slug: products.slug,
        nameEs: products.nameEs,
        nameEn: products.nameEn,
        descriptionEs: products.descriptionEs,
        descriptionEn: products.descriptionEn,
        priceUsdCents: products.priceUsdCents,
        categorySlug: categories.slug,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.isActive, true), eq(products.isAvailable, true)))
      .orderBy(asc(products.sortOrder), asc(products.nameEs)),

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

    db
      .select({
        slug: categories.slug,
        nameEs: categories.nameEs,
        nameEn: categories.nameEn,
      })
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.sortOrder)),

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

  const productItems: CatalogItem[] = productRows.map((row, index) => ({
    id: row.id,
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    description: { es: row.descriptionEs ?? "", en: row.descriptionEn ?? "" },
    priceUsdCents: row.priceUsdCents,
    categorySlug: row.categorySlug,
    kind: "product",
    tint: TINTS[index % TINTS.length],
    monogram: monogram(row.nameEs),
  }));

  const combosItems: CatalogItem[] = comboRows.map((row, index) => ({
    id: row.id,
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
    description: { es: row.descriptionEs ?? "", en: row.descriptionEn ?? "" },
    priceUsdCents: row.priceUsdCents,
    categorySlug: null,
    kind: "combo",
    tint: TINTS[(index + 2) % TINTS.length],
    monogram: monogram(row.nameEs),
  }));

  const categoryList: Category[] = categoryRows.map((row) => ({
    slug: row.slug,
    name: { es: row.nameEs, en: row.nameEn },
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
