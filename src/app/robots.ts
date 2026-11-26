import type { MetadataRoute } from "next";
import { absoluteUrl, getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        "/carrito",
        "/finalizar",
        "/pedido/",
        "/pedidos",
        "/cuenta",
        "/favoritos",
        "/en/carrito",
        "/en/finalizar",
        "/en/pedido/",
        "/en/pedidos",
        "/en/cuenta",
        "/en/favoritos",
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
    host: getSiteUrl(),
  };
}
