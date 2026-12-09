import type { MetadataRoute } from "next";
import { getSitemapData } from "@/lib/queries";
import { absoluteUrl, localePath } from "@/lib/site";

// El catálogo cambia desde el admin; una hora es suficiente para SEO.
export const revalidate = 3600;

type ChangeFrequency = MetadataRoute.Sitemap[number]["changeFrequency"];

const lastModified = new Date();

function localizedEntries({
  path,
  priority,
  changeFrequency,
  images,
}: {
  path: string;
  priority: number;
  changeFrequency: ChangeFrequency;
  images?: string[];
}): MetadataRoute.Sitemap {
  const es = absoluteUrl(localePath("es", path));
  const en = absoluteUrl(localePath("en", path));
  const languages = { es, en, "x-default": es };

  return [
    {
      url: es,
      lastModified,
      changeFrequency,
      priority,
      alternates: { languages },
      ...(images?.length ? { images } : {}),
    },
    {
      url: en,
      lastModified,
      changeFrequency,
      priority,
      alternates: { languages },
      ...(images?.length ? { images } : {}),
    },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    ...localizedEntries({
      path: "/",
      priority: 1,
      changeFrequency: "weekly",
    }),
    ...localizedEntries({
      path: "/catalogo",
      priority: 0.9,
      changeFrequency: "daily",
    }),
    ...localizedEntries({
      path: "/combos",
      priority: 0.8,
      changeFrequency: "weekly",
    }),
    ...localizedEntries({
      path: "/ofertas",
      priority: 0.8,
      changeFrequency: "daily",
    }),
    ...localizedEntries({
      path: "/zonas",
      priority: 0.7,
      changeFrequency: "monthly",
    }),
    ...localizedEntries({
      path: "/como-funciona",
      priority: 0.7,
      changeFrequency: "monthly",
    }),
    ...localizedEntries({
      path: "/contacto",
      priority: 0.6,
      changeFrequency: "monthly",
    }),
    ...localizedEntries({
      path: "/terminos",
      priority: 0.3,
      changeFrequency: "yearly",
    }),
    ...localizedEntries({
      path: "/privacidad",
      priority: 0.3,
      changeFrequency: "yearly",
    }),
  ];

  try {
    const { products, categories } = await getSitemapData();

    for (const category of categories) {
      entries.push(
        ...localizedEntries({
          path: `/catalogo?categoria=${encodeURIComponent(category)}`,
          priority: 0.7,
          changeFrequency: "daily",
        }),
      );
    }

    for (const product of products) {
      entries.push(
        ...localizedEntries({
          path: `/catalogo/${product.slug}`,
          priority: 0.6,
          changeFrequency: "weekly",
          images: product.imageUrl ? [absoluteUrl(product.imageUrl)] : undefined,
        }),
      );
    }
  } catch (error) {
    // Si Supabase falla, el sitemap conserva las rutas principales en vez de
    // devolver un 500 que Google interpretaría como sitio caído.
    console.error("[sitemap] no se pudo leer el catálogo", error);
  }

  return entries;
}
