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
  ratingAverage?: number | null;
  reviewCount?: number;
};

export type Category = {
  slug: string;
  name: { es: string; en: string };
  /** Nombre del icono de Lucide; la tienda cae a un icono genérico si falta. */
  icon: string | null;
  /** Productos visibles en la tienda; se usa en la portada y los filtros. */
  productCount?: number;
};

export type CategoryDetail = Category & {
  description: { es: string; en: string };
  coverImageUrl: string | null;
  productCount: number;
  ratingAverage: number | null;
  reviewCount: number;
};

export type Zone = {
  id: string;
  name: string;
  feeUsdCents: number;
};
