import { z } from "zod";

export const checkoutLineSchema = z.object({
  kind: z.enum(["product", "combo", "custom_combo"]),
  refId: z.uuid().nullish(),
  variantId: z.uuid().nullish(),
  packagingId: z.uuid().nullish(),
  modifierIds: z.array(z.uuid()).max(20).default([]),
  comboSlots: z
    .array(
      z.object({
        slotId: z.uuid(),
        optionIds: z.array(z.uuid()).min(1).max(5),
      }),
    )
    .max(10)
    .default([]),
  comboExtras: z
    .array(
      z.object({
        productId: z.uuid(),
        qty: z.number().int().min(1).max(20),
      }),
    )
    .max(30)
    .default([]),
  customItems: z
    .array(
      z.object({
        productId: z.uuid(),
        qty: z.number().int().min(1).max(20),
      }),
    )
    .max(30)
    .default([]),
  qty: z.number().int().min(1).max(20),
});

export const checkoutSchema = z.object({
  lines: z.array(checkoutLineSchema).min(1).max(30),
  couponCode: z.string().trim().max(32).optional(),
  useWelcomeBonus: z.boolean().optional(),
  pointsToRedeem: z.number().int().min(0).max(1_000_000).optional(),

  payer: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.email().max(160),
    phone: z.string().trim().max(40).default(""),
    country: z.string().trim().min(2).max(60),
  }),

  recipient: z.object({
    name: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(6).max(40),
    zoneId: z.uuid(),
    addressLine: z.string().trim().min(5).max(240),
    reference: z.string().trim().max(240).default(""),
    notes: z.string().trim().max(500).default(""),
  }),

  delivery: z.object({
    slotId: z.uuid().nullish(),
    lat: z.number().min(19.4).max(21.1).nullish(),
    lng: z.number().min(-78.6).max(-75.9).nullish(),
  }),

  paymentMethodId: z.uuid(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type CheckoutLineInput = z.infer<typeof checkoutLineSchema>;
