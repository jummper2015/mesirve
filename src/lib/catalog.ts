export type CatalogItem = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  description: { es: string; en: string };
  priceUsdCents: number;
  /** Precio anterior si está en oferta; siempre mayor que el actual. */
  compareAtPriceUsdCents?: number | null;
  imageUrl: string | null;
  categorySlug: string | null;
  kind: "product" | "combo";
  /** Arte provisional hasta tener fotografía real. */
  tint: string;
  monogram: string;
};

export type Category = {
  slug: string;
  name: { es: string; en: string };
  /** Nombre del icono de Lucide; la tienda cae a un icono genérico si falta. */
  icon: string | null;
};

export type Zone = {
  id: string;
  name: string;
  feeUsdCents: number;
};
