import { describe, expect, it } from "vitest";

import { authErrorKey, safeNextPath } from "@/lib/auth-redirect";
import {
  clampDiscountBps,
  customComboPricing,
  discountCents,
} from "@/lib/combo-pricing";
import { addDays } from "@/lib/havana";
import { parseOrderStatus } from "@/lib/order-status";
import {
  paymentDetailsForLocale,
  readPaymentDetails,
} from "@/lib/payment-details";
import {
  buildTemplateCsv,
  IMPORT_MAX_ROWS,
  parseProductCsv,
} from "@/lib/product-import";
import { slugify } from "@/lib/slug";
import { whatsappUrl } from "@/lib/whatsapp";

describe("slugify", () => {
  it("normaliza acentos, espacios y signos", () => {
    expect(slugify("Café con leche")).toBe("cafe-con-leche");
    expect(slugify("  ¡Oferta!  ")).toBe("oferta");
    expect(slugify("a---b")).toBe("a-b");
  });

  it("limita el largo a 80 caracteres", () => {
    expect(slugify("a".repeat(120))).toHaveLength(80);
  });
});

describe("combo pricing", () => {
  it("aplica el descuento global sobre la suma de productos", () => {
    const pricing = customComboPricing(
      [
        { priceUsdCents: 1000, qty: 1 },
        { priceUsdCents: 250, qty: 2 },
      ],
      1000,
    );

    expect(pricing).toEqual({
      regularCents: 1500,
      discountCents: 150,
      totalCents: 1350,
    });
  });

  it("redondea a centavos y no acepta descuentos fuera de rango", () => {
    expect(discountCents(999, 1000)).toBe(100);
    expect(clampDiscountBps(-10)).toBe(0);
    expect(clampDiscountBps(9000)).toBe(5000);
    expect(customComboPricing([], 1000).totalCents).toBe(0);
  });
});

describe("safeNextPath", () => {
  it("acepta solo rutas internas", () => {
    expect(safeNextPath("/pedidos")).toBe("/pedidos");
    expect(safeNextPath("/cuenta?tab=favoritos")).toBe("/cuenta?tab=favoritos");
  });

  it("rechaza destinos externos y protocol-relative", () => {
    expect(safeNextPath("https://evil.example")).toBe("/cuenta");
    expect(safeNextPath("//evil.example")).toBe("/cuenta");
    expect(safeNextPath("javascript:alert(1)")).toBe("/cuenta");
  });

  it("usa el fallback cuando no hay destino", () => {
    expect(safeNextPath(null)).toBe("/cuenta");
    expect(safeNextPath("")).toBe("/cuenta");
    expect(safeNextPath(undefined, "/favoritos")).toBe("/favoritos");
  });
});

describe("authErrorKey", () => {
  it("reconoce códigos conocidos", () => {
    expect(authErrorKey("unverified")).toBe("unverified");
    expect(authErrorKey("password_mismatch")).toBe("password_mismatch");
  });

  it("cae a unknown con códigos desconocidos o vacíos", () => {
    expect(authErrorKey("otro")).toBe("unknown");
    expect(authErrorKey(null)).toBe("unknown");
  });
});

describe("whatsappUrl", () => {
  it("limpia el número y codifica el mensaje", () => {
    expect(
      whatsappUrl("+53 555 000 0000", ["Hola", "", "Pedido MS-2026-000001"]),
    ).toBe(
      "https://wa.me/535550000000?text=Hola%0APedido%20MS-2026-000001",
    );
  });
});

describe("payment details", () => {
  it("lee y recorta las versiones en español e inglés", () => {
    expect(
      readPaymentDetails({
        detailsEs: "  Titular: MESIRVE  ",
        detailsEn: "  Holder: MESIRVE  ",
      }),
    ).toEqual({ es: "Titular: MESIRVE", en: "Holder: MESIRVE" });
  });

  it("usa el español cuando falta el inglés", () => {
    expect(readPaymentDetails({ detailsEs: "Transferencia" })).toEqual({
      es: "Transferencia",
      en: "Transferencia",
    });
  });

  it("ignora valores inválidos", () => {
    expect(readPaymentDetails(null)).toEqual({ es: null, en: null });
    expect(readPaymentDetails(["no", "es", "objeto"])).toEqual({
      es: null,
      en: null,
    });
    expect(paymentDetailsForLocale({ detailsEn: "Only English" }, "en")).toBe(
      "Only English",
    );
  });
});

describe("addDays", () => {
  it("cruza meses y años", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("respeta el año bisiesto", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
  });
});

describe("parseOrderStatus", () => {
  it("acepta estados conocidos", () => {
    expect(parseOrderStatus("delivered")).toBe("delivered");
    expect(parseOrderStatus("pending_payment")).toBe("pending_payment");
  });

  it("rechaza estados desconocidos", () => {
    expect(parseOrderStatus("Delivered")).toBeNull();
    expect(parseOrderStatus(undefined)).toBeNull();
  });
});

describe("parseProductCsv", () => {
  it("lee un CSV mínimo", () => {
    const result = parseProductCsv(
      "nombre_es,precio_usd\nPollo asado,12.50\n",
    );

    expect(result.headerError).toBeNull();
    expect(result.issues).toEqual([]);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      slug: "pollo-asado",
      nameEs: "Pollo asado",
      priceCents: 1250,
      isAvailable: true,
      isActive: true,
    });
    expect(result.present).toEqual(
      expect.arrayContaining(["nameEs", "price"]),
    );
  });

  it("acepta BOM, punto y coma, comillas y precio con coma", () => {
    const result = parseProductCsv(
      '\uFEFFnombre_es;precio_usd;descripcion_es\r\n"Pollo, entero";12,50;"Adobado 12 horas"\r\n',
    );

    expect(result.headerError).toBeNull();
    expect(result.issues).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      slug: "pollo-entero",
      nameEs: "Pollo, entero",
      priceCents: 1250,
      descriptionEs: "Adobado 12 horas",
    });
  });

  it("acumula errores por fila sin perder las válidas", () => {
    const result = parseProductCsv(
      "nombre_es,precio_usd\n,abc\nPollo,10\n",
    );

    expect(result.rows).toHaveLength(1);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].message).toContain("nombre");
    expect(result.issues[0].message).toContain("precio");
  });

  it("rechaza un precio anterior menor o igual al actual", () => {
    const result = parseProductCsv(
      "nombre_es,precio_usd,precio_anterior_usd\nPollo,10,10\n",
    );

    expect(result.rows).toHaveLength(0);
    expect(result.issues[0].message).toContain("precio anterior");
  });

  it("detecta slugs duplicados", () => {
    const result = parseProductCsv(
      "slug,nombre_es,precio_usd\npollo,Pollo,10\npollo,Pollo 2,12\n",
    );

    expect(result.rows).toHaveLength(1);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].message).toContain("se repite");
  });

  it("exige las columnas obligatorias", () => {
    const result = parseProductCsv("nombre_es\nPollo\n");

    expect(result.headerError).toContain("precio_usd");
  });

  it("limita la cantidad de filas", () => {
    const rows = Array.from(
      { length: IMPORT_MAX_ROWS + 1 },
      (_, index) => `Producto ${index},1.00`,
    );
    const result = parseProductCsv(
      ["nombre_es,precio_usd", ...rows].join("\n"),
    );

    expect(result.headerError).toContain(String(IMPORT_MAX_ROWS));
  });

  it("rechaza comillas sin cerrar", () => {
    const result = parseProductCsv('nombre_es,precio_usd\n"Pollo,10\n');

    expect(result.headerError).toContain("comillas");
  });
});

describe("buildTemplateCsv", () => {
  it("genera una plantilla con BOM y encabezados en español", () => {
    const csv = buildTemplateCsv();

    expect(csv.startsWith("\uFEFFslug;nombre_es;")).toBe(true);
    expect(csv).toContain(";precio_usd;");
    expect(csv).toContain('"Pollo asado de ejemplo"');
    expect(csv).toContain('"12.50"');
  });
});
