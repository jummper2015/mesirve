import { describe, expect, it } from "vitest";

import { authErrorKey, safeNextPath } from "@/lib/auth-redirect";
import {
  clampDiscountBps,
  customComboPricing,
  discountCents,
} from "@/lib/combo-pricing";
import {
  couponDiscountCents,
  couponWindowActive,
  normalizeCouponCode,
} from "@/lib/coupons";
import { addDays } from "@/lib/havana";
import {
  managerCommissionCup,
  maxRedeemablePoints,
  normalizeReferralCode,
  orderLoyaltyBreakdown,
  pointsForOrder,
  pointsToCents,
  referralPointsFor,
} from "@/lib/loyalty";
import {
  offerDiscountCents,
  offerPriceCents,
  offerWindowActive,
  pickBestOffer,
  type OfferRule,
} from "@/lib/offers";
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

describe("offer pricing", () => {
  const offer = (
    overrides: Partial<OfferRule> & Pick<OfferRule, "id">,
  ): OfferRule => {
    const { id, ...rest } = overrides;
    return {
      id,
      discountKind: "percent",
      discountValue: 1000,
      bonusPoints: 0,
      startsOn: "2026-12-01",
      endsOn: "2026-12-31",
      isActive: true,
      ...rest,
    };
  };

  it("aplica porcentaje y descuento fijo sin dejar el precio en cero", () => {
    expect(offerPriceCents(1000, "percent", 1500)).toBe(850);
    expect(offerPriceCents(1000, "fixed", 300)).toBe(700);
    expect(offerPriceCents(100, "fixed", 500)).toBe(1);
    expect(offerDiscountCents(1000, "percent", 5000)).toBe(500);
  });

  it("respeta la ventana de fechas y el estado activo", () => {
    expect(offerWindowActive(offer({ id: "a" }), "2026-12-07")).toBe(true);
    expect(offerWindowActive(offer({ id: "a" }), "2026-11-30")).toBe(false);
    expect(
      offerWindowActive(offer({ id: "a", isActive: false }), "2026-12-07"),
    ).toBe(false);
  });

  it("elige la oferta más barata y, en empate, más puntos", () => {
    const best = pickBestOffer(
      1000,
      [
        offer({ id: "a", discountValue: 1000, bonusPoints: 1 }),
        offer({
          id: "b",
          discountKind: "fixed",
          discountValue: 150,
          bonusPoints: 3,
        }),
      ],
      "2026-12-07",
    );

    expect(best).toMatchObject({
      offerId: "b",
      priceCents: 850,
      discountCents: 150,
      bonusPoints: 3,
    });
  });
});

describe("coupons", () => {
  it("normaliza el código a mayúsculas", () => {
    expect(normalizeCouponCode("  bienvenido10 ")).toBe("BIENVENIDO10");
  });

  it("calcula porcentaje, tope y descuento fijo", () => {
    expect(couponDiscountCents(5000, "percent", 1000)).toBe(500);
    expect(couponDiscountCents(5000, "percent", 5000, 1200)).toBe(1200);
    expect(couponDiscountCents(5000, "fixed", 800)).toBe(800);
    expect(couponDiscountCents(5000, "fixed", 9000)).toBe(5000);
  });

  it("valida la ventana del cupón", () => {
    const coupon = {
      startsOn: "2026-12-01",
      endsOn: "2026-12-31",
      isActive: true,
    };
    expect(couponWindowActive(coupon, "2026-12-07")).toBe(true);
    expect(couponWindowActive(coupon, "2027-01-01")).toBe(false);
    expect(
      couponWindowActive({ ...coupon, isActive: false }, "2026-12-07"),
    ).toBe(false);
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

describe("loyalty points", () => {
  it("da 1 punto por pedido y 2 desde 100 USD de producto", () => {
    expect(
      pointsForOrder({ productSubtotalUsdCents: 840 }),
    ).toBe(1);
    expect(
      pointsForOrder({ productSubtotalUsdCents: 9_999 }),
    ).toBe(1);
    expect(
      pointsForOrder({ productSubtotalUsdCents: 10_000 }),
    ).toBe(2);
    expect(
      pointsForOrder({ productSubtotalUsdCents: 25_000 }),
    ).toBe(2);
  });

  it("usa el subtotal después del cupón para decidir el nivel", () => {
    expect(
      orderLoyaltyBreakdown({
        productSubtotalUsdCents: 11_000,
        couponDiscountUsdCents: 2_000,
      }),
    ).toMatchObject({
      pointsBaseUsdCents: 9_000,
      tierPoints: 1,
      totalPoints: 1,
    });
  });

  it("suma los puntos extra de oferta y cupón y los topa en el máximo", () => {
    expect(
      orderLoyaltyBreakdown({
        productSubtotalUsdCents: 5_000,
        couponDiscountUsdCents: 0,
        bonusPoints: 3,
        maxBonusPoints: 5,
      }),
    ).toMatchObject({ tierPoints: 1, bonusPoints: 3, totalPoints: 4 });

    expect(
      pointsForOrder({
        productSubtotalUsdCents: 10_000,
        bonusPoints: 10,
        maxBonusPoints: 4,
      }),
    ).toBe(6);
  });

  it("el referidor gana 1 punto por cada pedido entregado", () => {
    expect(referralPointsFor()).toBe(1);
  });

  it("limita el canje al saldo y al producto pagado, con puntos de 1 USD", () => {
    expect(
      maxRedeemablePoints({
        balance: 500,
        subtotalUsdCents: 840,
        discountUsdCents: 84,
      }),
    ).toBe(7);
    expect(
      maxRedeemablePoints({
        balance: 3,
        subtotalUsdCents: 840,
        discountUsdCents: 84,
      }),
    ).toBe(3);
    expect(
      maxRedeemablePoints({
        balance: 50,
        subtotalUsdCents: 840,
        discountUsdCents: 0,
        welcomeBonusUsdCents: 500,
      }),
    ).toBe(3);
    expect(pointsToCents(5)).toBe(500);
  });

  it("calcula la comisión del gestor en CUP por pedido pagado", () => {
    expect(
      managerCommissionCup({ productSubtotalUsdCents: 3_999 }),
    ).toBe(0);
    expect(
      managerCommissionCup({ productSubtotalUsdCents: 4_000 }),
    ).toBe(2_500);
    expect(
      managerCommissionCup({ productSubtotalUsdCents: 9_999 }),
    ).toBe(2_500);
    expect(
      managerCommissionCup({ productSubtotalUsdCents: 10_000 }),
    ).toBe(5_000);
    expect(
      managerCommissionCup({
        productSubtotalUsdCents: 11_000,
        couponDiscountUsdCents: 2_000,
      }),
    ).toBe(2_500);
  });

  it("normaliza el código de referido", () => {
    expect(normalizeReferralCode(" ms-ab12! ")).toBe("MS-AB12");
    expect(normalizeReferralCode("")).toBeNull();
  });
});
