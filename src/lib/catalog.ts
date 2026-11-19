export type CatalogItem = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  description: { es: string; en: string };
  priceUsdCents: number;
  categorySlug: string | null;
  kind: "product" | "combo";
  /** Arte provisional hasta tener fotografía real. */
  tint: string;
  monogram: string;
};

export type Category = {
  slug: string;
  name: { es: string; en: string };
};

export type Zone = {
  id: string;
  name: string;
  feeUsdCents: number;
};
