import type { MetadataRoute } from "next";

/**
 * Manifest de la PWA. Next lo sirve en `/manifest.webmanifest` y el layout
 * público lo enlaza. El icono maskable comparte el arte de `public/icons`.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MESIRVE · De tu país a su mesa",
    short_name: "MESIRVE",
    description:
      "Productos, combos y regalos con entrega en Granma, Cuba. Compra desde el exterior y nosotros llevamos el pedido a tu familia.",
    lang: "es",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FBF7F2",
    theme_color: "#FBF7F2",
    categories: ["food", "shopping"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Catálogo",
        short_name: "Catálogo",
        url: "/catalogo",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Combos",
        short_name: "Combos",
        url: "/combos",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Favoritos",
        short_name: "Favoritos",
        url: "/favoritos",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
