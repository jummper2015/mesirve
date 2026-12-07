"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  cartItems,
  comboItems,
  comboSlotOptions,
  comboSlots,
  combos,
  products,
  productVariants,
  settings,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import type { CatalogFormState } from "@/lib/admin-catalog-form";
import { getComboOrderCount } from "@/lib/admin-combos";
import { slugify } from "@/lib/slug";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LIMITS = {
  name: 80,
  slug: 80,
  description: 700,
  url: 500,
  label: 80,
} as const;

type Result<T> =
  | { ok: true; values: T }
  | { ok: false; error: string };

function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function checked(formData: FormData, name: string) {
  const value = formData.get(name);
  return value === "on" || value === "true" || value === "1";
}

function optionalInt(
  raw: string,
  min: number,
  max: number,
): number | null | undefined {
  if (!raw) return null;
  if (!/^\d{1,5}$/.test(raw)) return undefined;
  const value = Number(raw);
  if (value < min || value > max) return undefined;
  return value;
}

function parsePriceCents(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  if (!Number.isFinite(cents) || cents < 1 || cents > 1_000_000) return null;
  return cents;
}

function parseSignedCents(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  if (!/^-?\d{1,5}(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  if (!Number.isFinite(cents) || Math.abs(cents) > 1_000_000) return null;
  return cents;
}

function isHttpUrl(value: string) {
  if (value.startsWith("/")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function errorCode(error: unknown) {
  let current: unknown = error;

  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === "object" && current !== null && "code" in current) {
      const code = (current as { code?: unknown }).code;
      if (typeof code === "string" && /^\d{5}$/.test(code)) return code;
    }
    current = (current as { cause?: unknown }).cause;
  }

  return "";
}

function saveError(error: unknown) {
  const code = errorCode(error);
  if (code === "23505") return "slug_taken";
  if (code === "23503") return "product";
  console.error("[admin-combos] no se pudo guardar:", error);
  return "unknown";
}

function safeReturn(formData: FormData, fallback: string) {
  const value = String(formData.get("returnTo") ?? "");
  return value.startsWith("/admin/") ? value : fallback;
}

function withParam(path: string, key: string, value: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${key}=${value}`;
}

function revalidateCombos() {
  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath("/combos");
  revalidatePath("/admin/combos");
}

/* -------------------------------------------------------------------------- */
/* Combo                                                                      */
/* -------------------------------------------------------------------------- */

type ComboValues = {
  slug: string;
  kind: "house" | "builder";
  nameEs: string;
  nameEn: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  priceUsdCents: number;
  discountBps: number;
  allowExtras: boolean;
  maxExtras: number;
  imageUrl: string | null;
  isActive: boolean;
  isAvailable: boolean;
  sortOrder: number;
};

function readCombo(formData: FormData): Result<ComboValues> {
  const nameEs = field(formData, "nameEs");
  if (!nameEs || nameEs.length > LIMITS.name) {
    return { ok: false, error: "name" };
  }

  const nameEn = field(formData, "nameEn") || nameEs;
  const slug = slugify(field(formData, "slug") || nameEs);
  if (!slug || slug.length > LIMITS.slug) {
    return { ok: false, error: "slug" };
  }

  const kind = field(formData, "kind");
  if (kind !== "house" && kind !== "builder") {
    return { ok: false, error: "kind" };
  }

  const priceUsdCents = parsePriceCents(field(formData, "price"));
  if (priceUsdCents === null) return { ok: false, error: "price" };

  const rawDiscount = field(formData, "discountPercent") || "0";
  if (!/^\d{1,2}$/.test(rawDiscount)) return { ok: false, error: "discount" };
  const discountPercent = Number(rawDiscount);
  if (discountPercent > 50) return { ok: false, error: "discount" };

  const descriptionEs = field(formData, "descriptionEs");
  const descriptionEn = field(formData, "descriptionEn");
  if (
    descriptionEs.length > LIMITS.description ||
    descriptionEn.length > LIMITS.description
  ) {
    return { ok: false, error: "name" };
  }

  const imageUrl = field(formData, "imageUrl");
  if (imageUrl && (imageUrl.length > LIMITS.url || !isHttpUrl(imageUrl))) {
    return { ok: false, error: "url" };
  }

  const maxExtras = optionalInt(field(formData, "maxExtras"), 0, 30);
  if (maxExtras === undefined || maxExtras === null) {
    return { ok: false, error: "extras" };
  }

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 9999);
  if (sortOrder === undefined) return { ok: false, error: "number" };

  return {
    ok: true,
    values: {
      slug,
      kind,
      nameEs,
      nameEn,
      descriptionEs: descriptionEs || null,
      descriptionEn: descriptionEn || null,
      priceUsdCents,
      discountBps: discountPercent * 100,
      allowExtras: checked(formData, "allowExtras"),
      maxExtras,
      imageUrl: imageUrl || null,
      isActive: checked(formData, "isActive"),
      isAvailable: checked(formData, "isAvailable"),
      sortOrder: sortOrder ?? 0,
    },
  };
}

export async function createCombo(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const parsed = readCombo(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  let id: string;
  try {
    const [row] = await db
      .insert(combos)
      .values(parsed.values)
      .returning({ id: combos.id });
    id = row.id;
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCombos();
  redirect(`/admin/combos/${id}?ok=created`);
}

export async function updateCombo(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const id = field(formData, "id");
  if (!UUID.test(id)) return { error: "not_found", savedAt: null };

  const parsed = readCombo(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  try {
    const updated = await db
      .update(combos)
      .set(parsed.values)
      .where(eq(combos.id, id))
      .returning({ id: combos.id });

    if (updated.length === 0) return { error: "not_found", savedAt: null };
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCombos();
  return { error: null, savedAt: Date.now() };
}

export async function toggleComboActive(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isActive: combos.isActive })
      .from(combos)
      .where(eq(combos.id, id))
      .limit(1);

    if (row) {
      await db
        .update(combos)
        .set({ isActive: !row.isActive })
        .where(eq(combos.id, id));
      revalidateCombos();
    }
  }

  redirect(safeReturn(formData, "/admin/combos"));
}

export async function toggleComboAvailability(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isAvailable: combos.isAvailable })
      .from(combos)
      .where(eq(combos.id, id))
      .limit(1);

    if (row) {
      await db
        .update(combos)
        .set({ isAvailable: !row.isAvailable })
        .where(eq(combos.id, id));
      revalidateCombos();
    }
  }

  redirect(safeReturn(formData, "/admin/combos"));
}

export async function deleteCombo(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const returnTo = "/admin/combos";

  if (!UUID.test(id)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const [combo] = await db
    .select({ id: combos.id })
    .from(combos)
    .where(eq(combos.id, id))
    .limit(1);

  if (!combo) redirect(withParam(returnTo, "error", "not_found"));

  // El combo deja de existir para el cliente en ambos casos: si se archiva por
  // tener pedidos, las líneas viejas del carrito tampoco deben poder comprarse.
  await db.delete(cartItems).where(eq(cartItems.comboId, id));

  if ((await getComboOrderCount(id)) > 0) {
    await db
      .update(combos)
      .set({ isActive: false, isAvailable: false })
      .where(eq(combos.id, id));
    revalidateCombos();
    redirect(withParam(returnTo, "error", "combo_has_orders"));
  }

  await db.delete(combos).where(eq(combos.id, id));
  revalidateCombos();
  redirect(withParam(returnTo, "ok", "combo_deleted"));
}

/* -------------------------------------------------------------------------- */
/* Productos incluidos                                                        */
/* -------------------------------------------------------------------------- */

async function productBelongsToVariant(
  productId: string,
  variantId: string,
): Promise<boolean> {
  if (!UUID.test(productId) || !UUID.test(variantId)) return false;
  const [row] = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(
      and(
        eq(productVariants.id, variantId),
        eq(productVariants.productId, productId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function addComboItem(formData: FormData) {
  await requireAdmin();

  const comboId = field(formData, "comboId");
  const returnTo = safeReturn(formData, `/admin/combos/${comboId}`);
  const productId = field(formData, "productId");
  const variantId = field(formData, "variantId");

  if (!UUID.test(comboId) || !UUID.test(productId)) {
    redirect(withParam(returnTo, "error", "product"));
  }

  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  if (!product) redirect(withParam(returnTo, "error", "product"));

  if (variantId && !(await productBelongsToVariant(productId, variantId))) {
    redirect(withParam(returnTo, "error", "variant"));
  }

  const quantity = optionalInt(field(formData, "quantity") || "1", 1, 20);
  if (quantity === undefined || quantity === null) {
    redirect(withParam(returnTo, "error", "number"));
  }

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 999);
  if (sortOrder === undefined) {
    redirect(withParam(returnTo, "error", "number"));
  }

  await db.insert(comboItems).values({
    comboId,
    productId,
    variantId: variantId || null,
    quantity,
    sortOrder: sortOrder ?? 0,
  });

  revalidateCombos();
  redirect(withParam(returnTo, "ok", "item_added"));
}

export async function updateComboItem(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const comboId = field(formData, "comboId");
  const returnTo = safeReturn(formData, `/admin/combos/${comboId}`);
  if (!UUID.test(id) || !UUID.test(comboId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const quantity = optionalInt(field(formData, "quantity") || "1", 1, 20);
  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 999);
  if (
    quantity === undefined ||
    quantity === null ||
    sortOrder === undefined
  ) {
    redirect(withParam(returnTo, "error", "number"));
  }

  await db
    .update(comboItems)
    .set({ quantity, sortOrder: sortOrder ?? 0 })
    .where(and(eq(comboItems.id, id), eq(comboItems.comboId, comboId)));

  revalidateCombos();
  redirect(withParam(returnTo, "ok", "item_updated"));
}

export async function deleteComboItem(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const comboId = field(formData, "comboId");
  const returnTo = safeReturn(formData, `/admin/combos/${comboId}`);
  if (!UUID.test(id) || !UUID.test(comboId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  await db
    .delete(comboItems)
    .where(and(eq(comboItems.id, id), eq(comboItems.comboId, comboId)));

  revalidateCombos();
  redirect(withParam(returnTo, "ok", "item_deleted"));
}

/* -------------------------------------------------------------------------- */
/* Espacios del constructor                                                   */
/* -------------------------------------------------------------------------- */

export async function addComboSlot(formData: FormData) {
  await requireAdmin();

  const comboId = field(formData, "comboId");
  const returnTo = safeReturn(formData, `/admin/combos/${comboId}`);
  if (!UUID.test(comboId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const labelEs = field(formData, "labelEs");
  if (!labelEs || labelEs.length > LIMITS.label) {
    redirect(withParam(returnTo, "error", "label"));
  }
  const labelEn = field(formData, "labelEn") || labelEs;

  const minSelect = optionalInt(field(formData, "minSelect") || "1", 0, 10);
  const maxSelect = optionalInt(field(formData, "maxSelect") || "1", 1, 20);
  if (
    minSelect === undefined ||
    minSelect === null ||
    maxSelect === undefined ||
    maxSelect === null ||
    maxSelect < minSelect
  ) {
    redirect(withParam(returnTo, "error", "number"));
  }

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 999);
  if (sortOrder === undefined) {
    redirect(withParam(returnTo, "error", "number"));
  }

  await db.insert(comboSlots).values({
    comboId,
    labelEs,
    labelEn,
    minSelect,
    maxSelect,
    sortOrder: sortOrder ?? 0,
  });

  revalidateCombos();
  redirect(withParam(returnTo, "ok", "slot_added"));
}

export async function updateComboSlot(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const comboId = field(formData, "comboId");
  const returnTo = safeReturn(formData, `/admin/combos/${comboId}`);
  if (!UUID.test(id) || !UUID.test(comboId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const labelEs = field(formData, "labelEs");
  if (!labelEs || labelEs.length > LIMITS.label) {
    redirect(withParam(returnTo, "error", "label"));
  }
  const labelEn = field(formData, "labelEn") || labelEs;

  const minSelect = optionalInt(field(formData, "minSelect") || "1", 0, 10);
  const maxSelect = optionalInt(field(formData, "maxSelect") || "1", 1, 20);
  if (
    minSelect === undefined ||
    minSelect === null ||
    maxSelect === undefined ||
    maxSelect === null ||
    maxSelect < minSelect
  ) {
    redirect(withParam(returnTo, "error", "number"));
  }

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 999);
  if (sortOrder === undefined) {
    redirect(withParam(returnTo, "error", "number"));
  }

  await db
    .update(comboSlots)
    .set({ labelEs, labelEn, minSelect, maxSelect, sortOrder: sortOrder ?? 0 })
    .where(and(eq(comboSlots.id, id), eq(comboSlots.comboId, comboId)));

  revalidateCombos();
  redirect(withParam(returnTo, "ok", "slot_updated"));
}

export async function deleteComboSlot(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const comboId = field(formData, "comboId");
  const returnTo = safeReturn(formData, `/admin/combos/${comboId}`);
  if (!UUID.test(id) || !UUID.test(comboId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  await db
    .delete(comboSlots)
    .where(and(eq(comboSlots.id, id), eq(comboSlots.comboId, comboId)));

  revalidateCombos();
  redirect(withParam(returnTo, "ok", "slot_deleted"));
}

export async function addComboSlotOption(formData: FormData) {
  await requireAdmin();

  const slotId = field(formData, "slotId");
  const comboId = field(formData, "comboId");
  const returnTo = safeReturn(formData, `/admin/combos/${comboId}`);
  const productId = field(formData, "productId");
  const variantId = field(formData, "variantId");

  if (!UUID.test(slotId) || !UUID.test(comboId) || !UUID.test(productId)) {
    redirect(withParam(returnTo, "error", "product"));
  }

  const [slot] = await db
    .select({ id: comboSlots.id })
    .from(comboSlots)
    .where(and(eq(comboSlots.id, slotId), eq(comboSlots.comboId, comboId)))
    .limit(1);
  if (!slot) redirect(withParam(returnTo, "error", "not_found"));

  if (variantId && !(await productBelongsToVariant(productId, variantId))) {
    redirect(withParam(returnTo, "error", "variant"));
  }

  const priceDeltaCents = parseSignedCents(field(formData, "priceDelta") || "0");
  if (priceDeltaCents === null) {
    redirect(withParam(returnTo, "error", "price"));
  }

  try {
    await db.insert(comboSlotOptions).values({
      slotId,
      productId,
      variantId: variantId || null,
      priceDeltaCents,
    });
  } catch (error) {
    redirect(withParam(returnTo, "error", saveError(error)));
  }

  revalidateCombos();
  redirect(withParam(returnTo, "ok", "option_added"));
}

export async function deleteComboSlotOption(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const comboId = field(formData, "comboId");
  const returnTo = safeReturn(formData, `/admin/combos/${comboId}`);
  if (!UUID.test(id) || !UUID.test(comboId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  await db.delete(comboSlotOptions).where(eq(comboSlotOptions.id, id));
  revalidateCombos();
  redirect(withParam(returnTo, "ok", "option_deleted"));
}

/* -------------------------------------------------------------------------- */
/* Reglas de combos personalizados                                            */
/* -------------------------------------------------------------------------- */

export async function saveComboSettings(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const rawDiscount = field(formData, "customDiscountPercent") || "10";
  const rawMin = field(formData, "customMinProducts") || "3";
  const rawMax = field(formData, "customMaxProducts") || "20";

  if (!/^\d{1,2}$/.test(rawDiscount)) {
    return { error: "discount", savedAt: null };
  }
  const discountPercent = Number(rawDiscount);
  if (discountPercent > 50) return { error: "discount", savedAt: null };

  const min = optionalInt(rawMin, 1, 20);
  const max = optionalInt(rawMax, 1, 30);
  if (min === undefined || min === null || max === undefined || max === null || max < min) {
    return { error: "number", savedAt: null };
  }

  try {
    await db.transaction(async (tx) => {
      const entries = [
        {
          key: "combo.custom_discount_bps",
          value: { bps: discountPercent * 100 },
        },
        { key: "combo.custom_min_products", value: { count: min } },
        { key: "combo.custom_max_products", value: { count: max } },
      ] as const;

      for (const entry of entries) {
        await tx
          .insert(settings)
          .values(entry)
          .onConflictDoUpdate({
            target: settings.key,
            set: { value: entry.value, updatedAt: new Date() },
          });
      }
    });
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCombos();
  return { error: null, savedAt: Date.now() };
}
