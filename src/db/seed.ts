import { db, getClient } from "./index";
import {
  categories,
  comboSlotOptions,
  combos,
  comboSlots,
  currencies,
  deliverySlots,
  fxRates,
  modifiers,
  modifierGroups,
  paymentMethods,
  productModifierGroups,
  products,
  productVariants,
  settings,
  zones,
} from "./schema";

async function seed() {
  console.log("Seeding MESIRVE…");

  await db
    .insert(currencies)
    .values([
      { code: "USD", symbol: "$", decimals: 2 },
      { code: "MXN", symbol: "$", decimals: 0 },
      { code: "EUR", symbol: "€", decimals: 2 },
      { code: "BRL", symbol: "R$", decimals: 2 },
      { code: "UYU", symbol: "$", decimals: 0 },
    ])
    .onConflictDoNothing();

  await db
    .insert(fxRates)
    .values([
      { quote: "MXN", rate: "18.40000000", effectiveOn: "2026-11-18" },
      { quote: "EUR", rate: "0.92000000", effectiveOn: "2026-11-18" },
      { quote: "BRL", rate: "5.60000000", effectiveOn: "2026-11-18" },
      { quote: "UYU", rate: "41.20000000", effectiveOn: "2026-11-18" },
    ])
    .onConflictDoNothing();

  const cats = await db
    .insert(categories)
    .values([
      { slug: "platos", nameEs: "Platos", nameEn: "Mains", sortOrder: 1 },
      { slug: "bebidas", nameEs: "Bebidas", nameEn: "Drinks", sortOrder: 2 },
      { slug: "dulces", nameEs: "Dulces", nameEn: "Sweets", sortOrder: 3 },
      { slug: "despensa", nameEs: "Despensa", nameEn: "Pantry", sortOrder: 4 },
    ])
    .onConflictDoNothing()
    .returning();

  const bySlug = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

  const inserted = await db
    .insert(products)
    .values([
      {
        slug: "pollo-asado",
        categoryId: bySlug.platos,
        nameEs: "Pollo asado entero",
        nameEn: "Whole roast chicken",
        descriptionEs: "Adobado 12 horas, horneado lento y servido con su jugo.",
        descriptionEn: "Marinated for 12 hours, slow roasted and served with its juices.",
        priceUsdCents: 1250,
        sortOrder: 1,
      },
      {
        slug: "arroz-con-pollo",
        categoryId: bySlug.platos,
        nameEs: "Arroz con pollo",
        nameEn: "Chicken rice",
        descriptionEs: "Porción generosa, con vegetales de temporada.",
        descriptionEn: "Generous portion with seasonal vegetables.",
        priceUsdCents: 890,
        sortOrder: 2,
      },
      {
        slug: "refresco-1-5",
        categoryId: bySlug.bebidas,
        nameEs: "Refresco 1.5 L",
        nameEn: "Soda 1.5 L",
        descriptionEs: "Bien frío, de nevera.",
        descriptionEn: "Ice cold, straight from the fridge.",
        priceUsdCents: 250,
        sortOrder: 1,
      },
      {
        slug: "flan-de-coco",
        categoryId: bySlug.dulces,
        nameEs: "Flan de coco",
        nameEn: "Coconut flan",
        descriptionEs: "Casero, con caramelo oscuro y coco rallado.",
        descriptionEn: "Homemade, with dark caramel and shredded coconut.",
        priceUsdCents: 380,
        sortOrder: 1,
      },
    ])
    .onConflictDoNothing()
    .returning();

  const productBySlug = Object.fromEntries(inserted.map((p) => [p.slug, p.id]));

  // Variantes: el pollo se vende entero o por mitad.
  const chickenId = productBySlug["pollo-asado"];
  if (chickenId) {
    await db
      .insert(productVariants)
      .values([
        {
          productId: chickenId,
          nameEs: "Entero",
          nameEn: "Whole",
          priceDeltaCents: 0,
          isDefault: true,
          sortOrder: 1,
        },
        {
          productId: chickenId,
          nameEs: "Medio",
          nameEn: "Half",
          priceDeltaCents: -450,
          sortOrder: 2,
        },
      ])
      .onConflictDoNothing();

    const [salsas] = await db
      .insert(modifierGroups)
      .values([
        {
          nameEs: "Salsas",
          nameEn: "Sauces",
          minSelect: 0,
          maxSelect: 2,
          isRequired: false,
        },
      ])
      .returning();

    const sauceMods = await db
      .insert(modifiers)
      .values([
        { groupId: salsas.id, nameEs: "Ají picante", nameEn: "Hot pepper", sortOrder: 1 },
        { groupId: salsas.id, nameEs: "Mojo", nameEn: "Mojo", sortOrder: 2 },
        { groupId: salsas.id, nameEs: "BBQ", nameEn: "BBQ", priceDeltaCents: 50, sortOrder: 3 },
      ])
      .returning();

    await db
      .insert(productModifierGroups)
      .values([{ productId: chickenId, groupId: salsas.id, sortOrder: 1 }])
      .onConflictDoNothing();

    void sauceMods;
  }

  const comboRows = await db
    .insert(combos)
    .values([
      {
        slug: "combo-familiar",
        kind: "house",
        nameEs: "Combo Familiar",
        nameEn: "Family Combo",
        descriptionEs: "Pollo asado entero, arroz moro, ensalada y refresco de 1.5 L.",
        descriptionEn: "Whole roast chicken, moro rice, salad and a 1.5 L soda.",
        priceUsdCents: 2450,
        sortOrder: 1,
      },
      {
        slug: "arma-tu-combo",
        kind: "builder",
        nameEs: "Arma tu combo",
        nameEn: "Build your combo",
        descriptionEs: "Un principal, una bebida y un postre. Tú eliges qué va en cada espacio.",
        descriptionEn: "One main, one drink and one dessert. You pick what goes in each slot.",
        priceUsdCents: 1490,
        sortOrder: 2,
      },
      {
        slug: "combo-ejecutivo",
        kind: "house",
        nameEs: "Combo Ejecutivo",
        nameEn: "Lunch Combo",
        descriptionEs: "Un plato del día, bebida y café. Listo a mediodía.",
        descriptionEn: "A dish of the day, a drink and coffee. Ready at noon.",
        priceUsdCents: 1290,
        sortOrder: 3,
      },
    ])
    .onConflictDoNothing()
    .returning();

  const builder = comboRows.find((c) => c.slug === "arma-tu-combo");
  if (builder) {
    const slots = await db
      .insert(comboSlots)
      .values([
        {
          comboId: builder.id,
          labelEs: "Elige un principal",
          labelEn: "Pick a main",
          minSelect: 1,
          maxSelect: 1,
          categoryId: bySlug.platos,
          sortOrder: 1,
        },
        {
          comboId: builder.id,
          labelEs: "Suma una bebida",
          labelEn: "Add a drink",
          minSelect: 1,
          maxSelect: 1,
          categoryId: bySlug.bebidas,
          sortOrder: 2,
        },
        {
          comboId: builder.id,
          labelEs: "Cierra con un postre",
          labelEn: "Finish with dessert",
          minSelect: 1,
          maxSelect: 1,
          categoryId: bySlug.dulces,
          sortOrder: 3,
        },
      ])
      .returning();

    for (const slot of slots) {
      const options = inserted
        .filter((p) => p.categoryId === slot.categoryId)
        .map((p) => ({ slotId: slot.id, productId: p.id }));

      if (options.length > 0) {
        await db.insert(comboSlotOptions).values(options).onConflictDoNothing();
      }
    }
  }

  // Municipios de Granma. Tarifas provisionales hasta que el cliente confirme.
  await db
    .insert(zones)
    .values([
      { name: "Manzanillo", feeUsdCents: 150, sortOrder: 1 },
      { name: "Bayamo", feeUsdCents: 200, sortOrder: 2 },
      { name: "Campechuela", feeUsdCents: 250, sortOrder: 3 },
      { name: "Jiguaní", feeUsdCents: 250, sortOrder: 4 },
      { name: "Yara", feeUsdCents: 250, sortOrder: 5 },
      { name: "Niquero", feeUsdCents: 300, sortOrder: 6 },
    ])
    .onConflictDoNothing();

  // Franjas provisionales: próximos 10 días, tres ventanas diarias.
  const havanaNoon = new Date(
    `${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Havana" }).format(new Date())}T12:00:00Z`,
  );
  const slotValues: {
    deliveryDate: string;
    startTime: string;
    endTime: string;
    capacity: number;
  }[] = [];

  for (let day = 1; day <= 10; day += 1) {
    const date = new Date(havanaNoon);
    date.setUTCDate(date.getUTCDate() + day);
    const iso = date.toISOString().slice(0, 10);

    for (const [startTime, endTime] of [
      ["10:00", "13:00"],
      ["14:00", "17:00"],
      ["17:00", "20:00"],
    ]) {
      slotValues.push({
        deliveryDate: iso,
        startTime,
        endTime,
        capacity: 8,
      });
    }
  }

  await db.insert(deliverySlots).values(slotValues).onConflictDoNothing();

  await db
    .insert(paymentMethods)
    .values([
      {
        code: "zelle-usd",
        countryCode: "US",
        currency: "USD",
        provider: "zelle",
        labelEs: "Zelle (USD)",
        labelEn: "Zelle (USD)",
        instructionsEs: "Envía el monto exacto e incluye el código del pedido en el concepto.",
        instructionsEn: "Send the exact amount and include the order code in the memo.",
        requiresProof: true,
        sortOrder: 1,
      },
      {
        code: "spei-mxn",
        countryCode: "MX",
        currency: "MXN",
        provider: "spei",
        labelEs: "Transferencia SPEI (MXN)",
        labelEn: "SPEI transfer (MXN)",
        instructionsEs: "Transfiere desde tu banco y guarda el comprobante.",
        instructionsEn: "Transfer from your bank and keep the receipt.",
        requiresProof: true,
        sortOrder: 2,
      },
      {
        code: "pix-brl",
        countryCode: "BR",
        currency: "BRL",
        provider: "pix",
        labelEs: "Pix (BRL)",
        labelEn: "Pix (BRL)",
        instructionsEs: "Escanea el QR y guarda el comprobante de Pix.",
        instructionsEn: "Scan the QR and keep the Pix receipt.",
        requiresProof: true,
        sortOrder: 3,
      },
      {
        code: "sepa-eur",
        countryCode: "EU",
        currency: "EUR",
        provider: "sepa",
        labelEs: "Transferencia SEPA (EUR)",
        labelEn: "SEPA transfer (EUR)",
        instructionsEs: "Usa el código del pedido como referencia.",
        instructionsEn: "Use the order code as the reference.",
        requiresProof: true,
        sortOrder: 4,
      },
      {
        code: "usdt-trc20",
        countryCode: null,
        currency: "USD",
        provider: "crypto",
        labelEs: "USDT (TRC20)",
        labelEn: "USDT (TRC20)",
        instructionsEs: "Envía el monto exacto y pega el hash de la transacción.",
        instructionsEn: "Send the exact amount and paste the transaction hash.",
        requiresProof: true,
        sortOrder: 5,
      },
      {
        code: "efectivo-cuba",
        countryCode: "CU",
        currency: "USD",
        provider: "cash_cuba",
        labelEs: "Pago local en Cuba",
        labelEn: "Local payment in Cuba",
        instructionsEs: "Se paga al recibir, en efectivo o transferencia nacional.",
        instructionsEn: "Pay on delivery, in cash or by local transfer.",
        requiresProof: false,
        sortOrder: 6,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(settings)
    .values([
      { key: "points.per_usd", value: { points: 1 } },
      { key: "points.value_usd_cents", value: { cents: 1 } },
      { key: "points.min_redeem", value: { points: 100 } },
      { key: "referral.referrer_bonus", value: { points: 300 } },
      { key: "referral.referee_bonus", value: { points: 150 } },
      { key: "combo.custom_discount_bps", value: { bps: 1000 } },
      { key: "combo.custom_min_products", value: { count: 3 } },
      { key: "combo.custom_max_products", value: { count: 20 } },
      { key: "quote.valid_hours", value: { hours: 24 } },
      { key: "fx.margin_percent", value: { percent: 0 } },
    ])
    .onConflictDoNothing();

  console.log("Seed complete.");
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getClient().end();
  });
