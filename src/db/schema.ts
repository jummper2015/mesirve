import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* -------------------------------------------------------------------------- */
/* Enums                                                                      */
/* -------------------------------------------------------------------------- */

export const orderStatus = pgEnum("order_status", [
  "pending_payment",
  "payment_review",
  "paid",
  "preparing",
  "on_the_way",
  "delivered",
  "cancelled",
  "rejected",
]);

export const paymentStatus = pgEnum("payment_status", [
  "pending",
  "proof_received",
  "approved",
  "rejected",
]);

export const paymentProvider = pgEnum("payment_provider", [
  "zelle",
  "spei",
  "pix",
  "sepa",
  "crypto",
  "cash_cuba",
  "other",
]);

export const pointsReason = pgEnum("points_reason", [
  "order_earned",
  "order_redeemed",
  "order_refund",
  "referral_bonus",
  "referee_welcome",
  "redemption_request",
  "redemption_refund",
  "manual_adjustment",
  "expired",
]);

export const referralStatus = pgEnum("referral_status", [
  "pending",
  "qualified",
  "rewarded",
  "cancelled",
]);

export const comboKind = pgEnum("combo_kind", ["house", "builder"]);

export const fxSource = pgEnum("fx_source", ["manual", "api"]);

export const packagingKind = pgEnum("packaging_kind", [
  "unit",
  "box",
  "basket",
  "sack",
  "tube",
]);

export const offerDiscountKind = pgEnum("offer_discount_kind", [
  "percent",
  "fixed",
]);

export const couponKind = pgEnum("coupon_kind", ["percent", "fixed"]);

export const campaignStatus = pgEnum("campaign_status", [
  "draft",
  "pending",
  "approved",
  "rejected",
  "paused",
]);

export const redemptionStatus = pgEnum("redemption_status", [
  "pending",
  "approved",
  "rejected",
]);

export const managerLedgerReason = pgEnum("manager_ledger_reason", [
  "commission",
  "commission_reversal",
  "payout_request",
  "payout_refund",
  "manual_adjustment",
]);

export const welcomeBonusStatus = pgEnum("welcome_bonus_status", [
  "pending",
  "approved",
  "rejected",
  "used",
  "expired",
  "cancelled",
]);

/* -------------------------------------------------------------------------- */
/* People                                                                     */
/* -------------------------------------------------------------------------- */

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull(),
    fullName: text("full_name"),
    phone: text("phone"),
    countryCode: text("country_code"),
    preferredCurrency: text("preferred_currency").notNull().default("USD"),
    preferredLocale: text("preferred_locale").notNull().default("es"),
    isAdmin: boolean("is_admin").notNull().default(false),
    isManager: boolean("is_manager").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("profiles_email_idx").on(table.email),
    index("profiles_created_idx").on(table.createdAt),
  ],
);

export const addresses = pgTable(
  "addresses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    label: text("label"),
    recipientName: text("recipient_name").notNull(),
    recipientPhone: text("recipient_phone").notNull(),
    zoneId: uuid("zone_id").references(() => zones.id),
    street: text("street").notNull(),
    reference: text("reference"),
    notes: text("notes"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("addresses_profile_idx").on(table.profileId)],
);

export const favorites = pgTable(
  "favorites",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.profileId, table.productId] }),
    index("favorites_profile_idx").on(table.profileId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Money                                                                      */
/* -------------------------------------------------------------------------- */

export const currencies = pgTable("currencies", {
  code: text("code").primaryKey(),
  symbol: text("symbol").notNull(),
  decimals: integer("decimals").notNull().default(2),
  isActive: boolean("is_active").notNull().default(true),
});

export const fxRates = pgTable(
  "fx_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    base: text("base").notNull().default("USD"),
    quote: text("quote").notNull(),
    rate: numeric("rate", { precision: 18, scale: 8 }).notNull(),
    effectiveOn: date("effective_on").notNull(),
    source: fxSource("source").notNull().default("manual"),
    createdBy: uuid("created_by").references(() => profiles.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("fx_rates_pair_day_idx").on(
      table.base,
      table.quote,
      table.effectiveOn,
    ),
  ],
);

/* -------------------------------------------------------------------------- */
/* Catalog                                                                    */
/* -------------------------------------------------------------------------- */

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    descriptionEs: text("description_es"),
    descriptionEn: text("description_en"),
    coverImageUrl: text("cover_image_url"),
    icon: text("icon"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [uniqueIndex("categories_slug_idx").on(table.slug)],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    categoryId: uuid("category_id").references(() => categories.id),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    descriptionEs: text("description_es"),
    descriptionEn: text("description_en"),
    priceUsdCents: integer("price_usd_cents").notNull(),
    /** Precio anterior para mostrar una oferta; siempre mayor que el actual. */
    compareAtPriceUsdCents: integer("compare_at_price_usd_cents"),
    imageUrl: text("image_url"),
    isActive: boolean("is_active").notNull().default(true),
    isAvailable: boolean("is_available").notNull().default(true),
    maxPerOrder: integer("max_per_order"),
    prepMinutes: integer("prep_minutes"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("products_slug_idx").on(table.slug),
    index("products_category_idx").on(table.categoryId),
  ],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    priceDeltaCents: integer("price_delta_cents").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("product_variants_product_idx").on(table.productId)],
);

export const productPackaging = pgTable(
  "product_packaging",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    kind: packagingKind("kind").notNull().default("box"),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    unitsPerPack: integer("units_per_pack").notNull().default(1),
    /** Precio especial del empaque completo; no se calcula desde la unidad. */
    priceUsdCents: integer("price_usd_cents").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("product_packaging_product_idx").on(table.productId)],
);

export const modifierGroups = pgTable("modifier_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  minSelect: integer("min_select").notNull().default(0),
  maxSelect: integer("max_select").notNull().default(1),
  isRequired: boolean("is_required").notNull().default(false),
});

export const modifiers = pgTable(
  "modifiers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => modifierGroups.id, { onDelete: "cascade" }),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    priceDeltaCents: integer("price_delta_cents").notNull().default(0),
    isAvailable: boolean("is_available").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("modifiers_group_idx").on(table.groupId)],
);

export const productModifierGroups = pgTable(
  "product_modifier_groups",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => modifierGroups.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.productId, table.groupId] })],
);

export const combos = pgTable(
  "combos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    kind: comboKind("kind").notNull().default("house"),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    descriptionEs: text("description_es"),
    descriptionEn: text("description_en"),
    priceUsdCents: integer("price_usd_cents").notNull(),
    imageUrl: text("image_url"),
    /** Descuento para combos armables o personalizados, en puntos base (1000 = 10%). */
    discountBps: integer("discount_bps").notNull().default(0),
    allowExtras: boolean("allow_extras").notNull().default(true),
    maxExtras: integer("max_extras").notNull().default(10),
    isActive: boolean("is_active").notNull().default(true),
    isAvailable: boolean("is_available").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("combos_slug_idx").on(table.slug)],
);

export const comboItems = pgTable(
  "combo_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    comboId: uuid("combo_id")
      .notNull()
      .references(() => combos.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    quantity: integer("quantity").notNull().default(1),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("combo_items_combo_idx").on(table.comboId)],
);

export const comboSlots = pgTable(
  "combo_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    comboId: uuid("combo_id")
      .notNull()
      .references(() => combos.id, { onDelete: "cascade" }),
    labelEs: text("label_es").notNull(),
    labelEn: text("label_en").notNull(),
    minSelect: integer("min_select").notNull().default(1),
    maxSelect: integer("max_select").notNull().default(1),
    categoryId: uuid("category_id").references(() => categories.id),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("combo_slots_combo_idx").on(table.comboId)],
);

export const comboSlotOptions = pgTable(
  "combo_slot_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slotId: uuid("slot_id")
      .notNull()
      .references(() => comboSlots.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => productVariants.id, {
      onDelete: "cascade",
    }),
    priceDeltaCents: integer("price_delta_cents").notNull().default(0),
  },
  (table) => [
    uniqueIndex("combo_slot_options_unique_idx").on(
      table.slotId,
      table.productId,
      table.variantId,
    ),
  ],
);

/* -------------------------------------------------------------------------- */
/* Offers and coupons                                                         */
/* -------------------------------------------------------------------------- */

export const offers = pgTable(
  "offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    titleEs: text("title_es").notNull(),
    titleEn: text("title_en").notNull(),
    descriptionEs: text("description_es"),
    descriptionEn: text("description_en"),
    discountKind: offerDiscountKind("discount_kind").notNull().default("percent"),
    /** Porcentaje en puntos base (1000 = 10 %) o descuento fijo en centavos. */
    discountValue: integer("discount_value").notNull(),
    /** Puntos extra fijos que suma la oferta al pedido. */
    bonusPoints: integer("bonus_points").notNull().default(0),
    /** Legado: ya no se usa para calcular puntos. */
    pointsMultiplier: integer("points_multiplier").notNull().default(1),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("offers_slug_idx").on(table.slug),
    index("offers_window_idx").on(table.startsOn, table.endsOn),
  ],
);

export const offerProducts = pgTable(
  "offer_products",
  {
    offerId: uuid("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.offerId, table.productId] }),
    index("offer_products_product_idx").on(table.productId),
  ],
);

export const coupons = pgTable(
  "coupons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    descriptionEs: text("description_es"),
    descriptionEn: text("description_en"),
    kind: couponKind("kind").notNull().default("percent"),
    /** Porcentaje en puntos base (1000 = 10 %) o descuento fijo en centavos. */
    value: integer("value").notNull(),
    /** Puntos extra fijos que suma el cupón al pedido. */
    bonusPoints: integer("bonus_points").notNull().default(0),
    minSubtotalUsdCents: integer("min_subtotal_usd_cents").notNull().default(0),
    maxDiscountUsdCents: integer("max_discount_usd_cents"),
    maxUses: integer("max_uses"),
    maxUsesPerProfile: integer("max_uses_per_profile").notNull().default(1),
    usedCount: integer("used_count").notNull().default(0),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("coupons_code_idx").on(table.code),
    index("coupons_window_idx").on(table.startsOn, table.endsOn),
  ],
);

export const couponRedemptions = pgTable(
  "coupon_redemptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    couponId: uuid("coupon_id")
      .notNull()
      .references(() => coupons.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    discountUsdCents: integer("discount_usd_cents").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("coupon_redemptions_order_idx").on(table.orderId),
    index("coupon_redemptions_profile_idx").on(table.profileId),
    index("coupon_redemptions_coupon_idx").on(table.couponId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Delivery                                                                   */
/* -------------------------------------------------------------------------- */

export const zones = pgTable("zones", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  feeUsdCents: integer("fee_usd_cents").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const deliverySlots = pgTable(
  "delivery_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deliveryDate: date("delivery_date").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    capacity: integer("capacity").notNull().default(10),
    cutoffAt: timestamp("cutoff_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("delivery_slots_day_start_idx").on(
      table.deliveryDate,
      table.startTime,
    ),
  ],
);

export const couriers = pgTable("couriers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/* -------------------------------------------------------------------------- */
/* Cart                                                                       */
/* -------------------------------------------------------------------------- */

export const carts = pgTable(
  "carts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id").references(() => profiles.id, {
      onDelete: "cascade",
    }),
    sessionToken: text("session_token"),
    displayCurrency: text("display_currency").notNull().default("USD"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("carts_session_idx").on(table.sessionToken)],
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cartId: uuid("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id),
    comboId: uuid("combo_id").references(() => combos.id),
    variantId: uuid("variant_id").references(() => productVariants.id),
    quantity: integer("quantity").notNull().default(1),
    unitPriceUsdCents: integer("unit_price_usd_cents").notNull(),
    modifiers: jsonb("modifiers"),
    comboSelection: jsonb("combo_selection"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("cart_items_cart_idx").on(table.cartId)],
);

/* -------------------------------------------------------------------------- */
/* Welcome bonus                                                              */
/* -------------------------------------------------------------------------- */

export const welcomeBonusClaims = pgTable(
  "welcome_bonus_claims",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: welcomeBonusStatus("status").notNull().default("pending"),
    adminNote: text("admin_note"),
    reviewedBy: uuid("reviewed_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    usedOrderId: uuid("used_order_id"),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("welcome_bonus_claims_profile_idx").on(table.profileId),
    index("welcome_bonus_claims_status_idx").on(table.status),
  ],
);

/* -------------------------------------------------------------------------- */
/* Orders                                                                     */
/* -------------------------------------------------------------------------- */

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),

    profileId: uuid("profile_id").references(() => profiles.id),
    buyerName: text("buyer_name").notNull(),
    buyerEmail: text("buyer_email").notNull(),
    buyerPhone: text("buyer_phone"),
    buyerCountry: text("buyer_country"),

    recipientName: text("recipient_name").notNull(),
    recipientPhone: text("recipient_phone").notNull(),
    zoneId: uuid("zone_id").references(() => zones.id),
    addressLine: text("address_line").notNull(),
    addressReference: text("address_reference"),
    deliveryLat: numeric("delivery_lat", { precision: 9, scale: 6 }),
    deliveryLng: numeric("delivery_lng", { precision: 9, scale: 6 }),

    slotId: uuid("slot_id").references(() => deliverySlots.id),
    courierId: uuid("courier_id").references(() => couriers.id),
    notes: text("notes"),

    subtotalUsdCents: integer("subtotal_usd_cents").notNull(),
    deliveryFeeUsdCents: integer("delivery_fee_usd_cents").notNull().default(0),
    discountUsdCents: integer("discount_usd_cents").notNull().default(0),
    couponId: uuid("coupon_id").references(() => coupons.id, {
      onDelete: "set null",
    }),
    couponCode: text("coupon_code"),
    pointsRedeemed: integer("points_redeemed").notNull().default(0),
    /** Puntos extra fijos de ofertas y cupón, ya topados al crear el pedido. */
    bonusPoints: integer("bonus_points").notNull().default(0),
    /** Descuento del bono de bienvenida, en centavos. */
    welcomeBonusUsdCents: integer("welcome_bonus_usd_cents")
      .notNull()
      .default(0),
    welcomeClaimId: uuid("welcome_claim_id").references(
      () => welcomeBonusClaims.id,
      { onDelete: "set null" },
    ),
    /** Legado: ya no se usa para calcular puntos. */
    pointsMultiplier: integer("points_multiplier").notNull().default(1),
    totalUsdCents: integer("total_usd_cents").notNull(),

    displayCurrency: text("display_currency").notNull().default("USD"),
    fxRateUsed: numeric("fx_rate_used", { precision: 18, scale: 8 })
      .notNull()
      .default("1"),

    status: orderStatus("status").notNull().default("pending_payment"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("orders_code_idx").on(table.code),
    index("orders_status_idx").on(table.status),
    index("orders_created_idx").on(table.createdAt),
    index("orders_profile_created_idx").on(table.profileId, table.createdAt),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id),
    comboId: uuid("combo_id").references(() => combos.id),
    offerId: uuid("offer_id").references(() => offers.id, {
      onDelete: "set null",
    }),
    variantId: uuid("variant_id").references(() => productVariants.id),
    packagingId: uuid("packaging_id").references(() => productPackaging.id, {
      onDelete: "set null",
    }),
    packagingNameSnapshot: text("packaging_name_snapshot"),
    packagingUnits: integer("packaging_units"),
    nameSnapshot: text("name_snapshot").notNull(),
    unitPriceUsdCents: integer("unit_price_usd_cents").notNull(),
    quantity: integer("quantity").notNull().default(1),
    lineTotalUsdCents: integer("line_total_usd_cents").notNull(),
    pointsMultiplier: integer("points_multiplier").notNull().default(1),
    modifiers: jsonb("modifiers"),
    comboSelection: jsonb("combo_selection"),
    notes: text("notes"),
  },
  (table) => [index("order_items_order_idx").on(table.orderId)],
);

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment"),
    isVisible: boolean("is_visible").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("reviews_profile_order_product_idx").on(
      table.profileId,
      table.orderId,
      table.productId,
    ),
    index("reviews_product_idx").on(table.productId),
    index("reviews_created_idx").on(table.createdAt),
  ],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: orderStatus("status").notNull(),
    note: text("note"),
    createdBy: uuid("created_by").references(() => profiles.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("order_events_order_idx").on(table.orderId)],
);

/* -------------------------------------------------------------------------- */
/* Payments                                                                   */
/* -------------------------------------------------------------------------- */

export const paymentMethods = pgTable(
  "payment_methods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    countryCode: text("country_code"),
    currency: text("currency").notNull(),
    provider: paymentProvider("provider").notNull(),
    labelEs: text("label_es").notNull(),
    labelEn: text("label_en").notNull(),
    instructionsEs: text("instructions_es"),
    instructionsEn: text("instructions_en"),
    accountData: jsonb("account_data"),
    requiresProof: boolean("requires_proof").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [uniqueIndex("payment_methods_code_idx").on(table.code)],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    methodId: uuid("method_id")
      .notNull()
      .references(() => paymentMethods.id),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    currency: text("currency").notNull(),
    reference: text("reference"),
    proofUrl: text("proof_url"),
    txHash: text("tx_hash"),
    status: paymentStatus("status").notNull().default("pending"),
    rejectionReason: text("rejection_reason"),
    reviewedBy: uuid("reviewed_by").references(() => profiles.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("payments_order_idx").on(table.orderId),
    index("payments_status_idx").on(table.status),
    uniqueIndex("payments_tx_hash_idx").on(table.txHash),
  ],
);

/* -------------------------------------------------------------------------- */
/* Loyalty                                                                    */
/* -------------------------------------------------------------------------- */

export const pointsLedger = pgTable(
  "points_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id),
    delta: integer("delta").notNull(),
    reason: pointsReason("reason").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => profiles.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("points_ledger_profile_idx").on(table.profileId),
    uniqueIndex("points_ledger_order_reason_idx").on(
      table.orderId,
      table.reason,
    ),
  ],
);

export const referralCodes = pgTable(
  "referral_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    usesCount: integer("uses_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("referral_codes_code_idx").on(table.code),
    uniqueIndex("referral_codes_profile_idx").on(table.profileId),
  ],
);

export const referrals = pgTable(
  "referrals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referrerId: uuid("referrer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    refereeId: uuid("referee_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    codeId: uuid("code_id").references(() => referralCodes.id),
    status: referralStatus("status").notNull().default("pending"),
    qualifiedOrderId: uuid("qualified_order_id").references(() => orders.id),
    rewardedAt: timestamp("rewarded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("referrals_referee_idx").on(table.refereeId),
    index("referrals_referrer_idx").on(table.referrerId),
  ],
);

export const managerInvites = pgTable(
  "manager_invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    token: text("token").notNull(),
    email: text("email"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    usedBy: uuid("used_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("manager_invites_token_idx").on(table.token),
    index("manager_invites_created_idx").on(table.createdAt),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    titleEs: text("title_es").notNull(),
    titleEn: text("title_en").notNull(),
    bodyEs: text("body_es"),
    bodyEn: text("body_en"),
    href: text("href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("notifications_profile_idx").on(table.profileId, table.createdAt),
    index("notifications_unread_idx").on(table.profileId, table.readAt),
  ],
);

export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    managerId: uuid("manager_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    linkUrl: text("link_url"),
    status: campaignStatus("status").notNull().default("draft"),
    adminNote: text("admin_note"),
    startsOn: date("starts_on"),
    endsOn: date("ends_on"),
    reviewedBy: uuid("reviewed_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("campaigns_manager_idx").on(table.managerId),
    index("campaigns_status_idx").on(table.status),
  ],
);

export const pointsRedemptions = pgTable(
  "points_redemptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    points: integer("points").notNull(),
    status: redemptionStatus("status").notNull().default("pending"),
    method: text("method"),
    note: text("note"),
    adminNote: text("admin_note"),
    reviewedBy: uuid("reviewed_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("points_redemptions_profile_idx").on(table.profileId),
    index("points_redemptions_status_idx").on(table.status),
  ],
);

export const managerLedger = pgTable(
  "manager_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    managerId: uuid("manager_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    /** Movimiento en CUP (entero, sin centavos). */
    delta: integer("delta").notNull(),
    reason: managerLedgerReason("reason").notNull(),
    note: text("note"),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("manager_ledger_manager_idx").on(table.managerId),
    uniqueIndex("manager_ledger_order_reason_idx").on(
      table.orderId,
      table.reason,
    ),
  ],
);

export const managerPayouts = pgTable(
  "manager_payouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    managerId: uuid("manager_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    amountCup: integer("amount_cup").notNull(),
    status: redemptionStatus("status").notNull().default("pending"),
    method: text("method"),
    note: text("note"),
    adminNote: text("admin_note"),
    reviewedBy: uuid("reviewed_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("manager_payouts_manager_idx").on(table.managerId),
    index("manager_payouts_status_idx").on(table.status),
  ],
);

/* -------------------------------------------------------------------------- */
/* Platform                                                                   */
/* -------------------------------------------------------------------------- */

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => profiles.id),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("audit_log_entity_idx").on(table.entity, table.entityId)],
);
