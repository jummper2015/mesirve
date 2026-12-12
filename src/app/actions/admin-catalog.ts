"use server";

import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  cartItems,
  categories,
  comboItems,
  comboSlotOptions,
  comboSlots,
  orderItems,
  productPackaging,
  products,
} from "@/db/schema";
import type { CatalogFormState } from "@/lib/admin-catalog-form";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/slug";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LIMITS = {
  name: 80,
  slug: 80,
  description: 600,
  icon: 40,
  url: 500,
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

/** Acepta «3,80», «3.80» o «3». Devuelve centavos. */
function parsePriceCents(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  if (!Number.isFinite(cents) || cents < 1 || cents > 1_000_000) return null;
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
      // Solo SQLSTATE (5 dígitos); evita confundirlo con ECONNRESET, etc.
      if (typeof code === "string" && /^\d{5}$/.test(code)) return code;
    }
    current = (current as { cause?: unknown }).cause;
  }

  return "";
}

function revalidateCatalog() {
  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath("/combos");
}

/** Traduce un fallo de escritura a un código de formulario y deja rastro si es desconocido. */
function saveError(error: unknown) {
  const code = errorCode(error);
  if (code === "23505") return "slug_taken";
  if (code === "23503") return "category";
  console.error("[admin-catalog] no se pudo guardar:", error);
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

/* -------------------------------------------------------------------------- */
/* Categorías                                                                 */
/* -------------------------------------------------------------------------- */

type CategoryValues = {
  slug: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  coverImageUrl: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
};

function readCategory(formData: FormData): Result<CategoryValues> {
  const nameEs = field(formData, "nameEs");
  if (!nameEs || nameEs.length > LIMITS.name) {
    return { ok: false, error: "name" };
  }

  const nameEn = field(formData, "nameEn") || nameEs;
  const slug = slugify(field(formData, "slug") || nameEs);
  if (!slug) return { ok: false, error: "slug" };

  const descriptionEs = field(formData, "descriptionEs");
  const descriptionEn = field(formData, "descriptionEn");
  if (
    descriptionEs.length > LIMITS.description ||
    descriptionEn.length > LIMITS.description
  ) {
    return { ok: false, error: "name" };
  }

  const coverImageUrl = field(formData, "coverImageUrl");
  if (
    coverImageUrl &&
    (coverImageUrl.length > LIMITS.url || !isHttpUrl(coverImageUrl))
  ) {
    return { ok: false, error: "url" };
  }

  const icon = field(formData, "icon");
  if (icon.length > LIMITS.icon) return { ok: false, error: "name" };

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 9999);
  if (sortOrder === undefined) return { ok: false, error: "number" };

  return {
    ok: true,
    values: {
      slug,
      nameEs,
      nameEn,
      descriptionEs: descriptionEs || null,
      descriptionEn: descriptionEn || null,
      coverImageUrl: coverImageUrl || null,
      icon: icon || null,
      sortOrder: sortOrder ?? 0,
      isActive: checked(formData, "isActive"),
    },
  };
}

export async function createCategory(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const parsed = readCategory(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  let id: string;
  try {
    const [row] = await db
      .insert(categories)
      .values(parsed.values)
      .returning({ id: categories.id });
    id = row.id;
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCatalog();
  redirect(`/admin/categorias/${id}?ok=created`);
}

export async function updateCategory(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const id = field(formData, "id");
  if (!UUID.test(id)) return { error: "not_found", savedAt: null };

  const parsed = readCategory(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  try {
    const updated = await db
      .update(categories)
      .set(parsed.values)
      .where(eq(categories.id, id))
      .returning({ id: categories.id });

    if (updated.length === 0) return { error: "not_found", savedAt: null };
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCatalog();
  return { error: null, savedAt: Date.now() };
}

export async function toggleCategoryActive(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isActive: categories.isActive })
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);

    if (row) {
      await db
        .update(categories)
        .set({ isActive: !row.isActive })
        .where(eq(categories.id, id));
      revalidateCatalog();
    }
  }

  redirect(safeReturn(formData, "/admin/categorias"));
}

export async function deleteCategory(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const returnTo = safeReturn(formData, "/admin/categorias");

  if (!UUID.test(id)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, id))
    .limit(1);

  if (!category) redirect(withParam(returnTo, "error", "not_found"));

  const [[productCount], [slotCount]] = await Promise.all([
    db
      .select({ value: count() })
      .from(products)
      .where(eq(products.categoryId, id)),
    db
      .select({ value: count() })
      .from(comboSlots)
      .where(eq(comboSlots.categoryId, id)),
  ]);

  // Si tiene productos o slots de combo, no se borra: se archiva para no romper
  // pedidos ni combos existentes.
  if (Number(productCount?.value ?? 0) > 0 || Number(slotCount?.value ?? 0) > 0) {
    await db
      .update(categories)
      .set({ isActive: false })
      .where(eq(categories.id, id));
    revalidateCatalog();
    redirect(withParam(returnTo, "error", "category_in_use"));
  }

  await db.delete(categories).where(eq(categories.id, id));
  revalidateCatalog();
  redirect(withParam(returnTo, "ok", "category_deleted"));
}

/* -------------------------------------------------------------------------- */
/* Productos                                                                  */
/* -------------------------------------------------------------------------- */

type ProductValues = {
  slug: string;
  categoryId: string | null;
  nameEs: string;
  nameEn: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  priceUsdCents: number;
  compareAtPriceUsdCents: number | null;
  imageUrl: string | null;
  isActive: boolean;
  isAvailable: boolean;
  maxPerOrder: number | null;
  prepMinutes: number | null;
  sortOrder: number;
};

async function readProduct(
  formData: FormData,
): Promise<Result<ProductValues>> {
  const nameEs = field(formData, "nameEs");
  if (!nameEs || nameEs.length > LIMITS.name) {
    return { ok: false, error: "name" };
  }

  const nameEn = field(formData, "nameEn") || nameEs;
  const slug = slugify(field(formData, "slug") || nameEs);
  if (!slug) return { ok: false, error: "slug" };

  const categoryId = field(formData, "categoryId");
  if (categoryId) {
    if (!UUID.test(categoryId)) return { ok: false, error: "category" };
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.id, categoryId))
      .limit(1);
    if (!category) return { ok: false, error: "category" };
  }

  const priceUsdCents = parsePriceCents(field(formData, "price"));
  if (priceUsdCents === null) return { ok: false, error: "price" };

  const rawCompareAt = field(formData, "compareAt");
  const compareAtPriceUsdCents = rawCompareAt
    ? parsePriceCents(rawCompareAt)
    : null;
  if (
    rawCompareAt &&
    (compareAtPriceUsdCents === null ||
      compareAtPriceUsdCents <= priceUsdCents)
  ) {
    return { ok: false, error: "compare" };
  }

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

  const maxPerOrder = optionalInt(field(formData, "maxPerOrder"), 1, 99);
  if (maxPerOrder === undefined) return { ok: false, error: "number" };

  const prepMinutes = optionalInt(field(formData, "prepMinutes"), 0, 600);
  if (prepMinutes === undefined) return { ok: false, error: "number" };

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 9999);
  if (sortOrder === undefined) return { ok: false, error: "number" };

  return {
    ok: true,
    values: {
      slug,
      categoryId: categoryId || null,
      nameEs,
      nameEn,
      descriptionEs: descriptionEs || null,
      descriptionEn: descriptionEn || null,
      priceUsdCents,
      compareAtPriceUsdCents,
      imageUrl: imageUrl || null,
      isActive: checked(formData, "isActive"),
      isAvailable: checked(formData, "isAvailable"),
      maxPerOrder,
      prepMinutes,
      sortOrder: sortOrder ?? 0,
    },
  };
}

export async function createProduct(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const parsed = await readProduct(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  let id: string;
  try {
    const [row] = await db
      .insert(products)
      .values(parsed.values)
      .returning({ id: products.id });
    id = row.id;
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCatalog();
  redirect(`/admin/catalogo/${id}?ok=created`);
}

export async function updateProduct(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const id = field(formData, "id");
  if (!UUID.test(id)) return { error: "not_found", savedAt: null };

  const parsed = await readProduct(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  try {
    const updated = await db
      .update(products)
      .set({ ...parsed.values, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning({ id: products.id });

    if (updated.length === 0) return { error: "not_found", savedAt: null };
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateCatalog();
  return { error: null, savedAt: Date.now() };
}

export async function toggleProductAvailability(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isAvailable: products.isAvailable })
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (row) {
      await db
        .update(products)
        .set({ isAvailable: !row.isAvailable, updatedAt: new Date() })
        .where(eq(products.id, id));
      revalidateCatalog();
    }
  }

  redirect(safeReturn(formData, "/admin/catalogo"));
}

export async function deleteProduct(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const returnTo = safeReturn(formData, "/admin/catalogo");

  if (!UUID.test(id)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, id))
    .limit(1);

  if (!product) redirect(withParam(returnTo, "error", "not_found"));

  const [[orders], [comboRefs], [slotOptionRefs]] = await Promise.all([
    db
      .select({ value: count() })
      .from(orderItems)
      .where(eq(orderItems.productId, id)),
    db
      .select({ value: count() })
      .from(comboItems)
      .where(eq(comboItems.productId, id)),
    db
      .select({ value: count() })
      .from(comboSlotOptions)
      .where(eq(comboSlotOptions.productId, id)),
  ]);

  // Un producto con historial de pedidos o dentro de un combo no se borra: se
  // oculta y se marca agotado para no romper pedidos, combos ni el constructor.
  if (
    Number(orders?.value ?? 0) > 0 ||
    Number(comboRefs?.value ?? 0) > 0 ||
    Number(slotOptionRefs?.value ?? 0) > 0
  ) {
    await db
      .update(products)
      .set({ isActive: false, isAvailable: false, updatedAt: new Date() })
      .where(eq(products.id, id));
    revalidateCatalog();
    redirect(
      withParam(
        returnTo,
        "error",
        Number(orders?.value ?? 0) > 0 ? "product_has_orders" : "product_in_use",
      ),
    );
  }

  // Carritos legacy pueden apuntar al producto o a sus variantes; se limpian
  // antes del borrado para no chocar con FKs sin acción.
  await db.delete(cartItems).where(eq(cartItems.productId, id));
  await db.delete(products).where(eq(products.id, id));
  revalidateCatalog();
  redirect(withParam(returnTo, "ok", "product_deleted"));
}

export async function toggleProductActive(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isActive: products.isActive })
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (row) {
      await db
        .update(products)
        .set({ isActive: !row.isActive, updatedAt: new Date() })
        .where(eq(products.id, id));
      revalidateCatalog();
    }
  }

  redirect(safeReturn(formData, "/admin/catalogo"));
}

/* -------------------------------------------------------------------------- */
/* Empaques (caja / cesto / saco / tubo)                                       */
/* -------------------------------------------------------------------------- */

type PackagingValues = {
  kind: "box" | "basket" | "sack" | "tube";
  nameEs: string;
  nameEn: string;
  unitsPerPack: number;
  priceUsdCents: number;
  isActive: boolean;
  sortOrder: number;
};

function readPackaging(formData: FormData): Result<PackagingValues> {
  const kind = field(formData, "kind");
  if (
    kind !== "box" &&
    kind !== "basket" &&
    kind !== "sack" &&
    kind !== "tube"
  ) {
    return { ok: false, error: "packaging_kind" };
  }

  const nameEs = field(formData, "nameEs");
  if (!nameEs || nameEs.length > LIMITS.name) {
    return { ok: false, error: "name" };
  }

  const nameEn = field(formData, "nameEn") || nameEs;
  const unitsPerPack = optionalInt(field(formData, "unitsPerPack"), 1, 99);
  if (unitsPerPack === undefined || unitsPerPack === null) {
    return { ok: false, error: "number" };
  }

  const priceUsdCents = parsePriceCents(field(formData, "price"));
  if (priceUsdCents === null) return { ok: false, error: "price" };

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 9999);
  if (sortOrder === undefined) return { ok: false, error: "number" };

  return {
    ok: true,
    values: {
      kind,
      nameEs,
      nameEn,
      unitsPerPack,
      priceUsdCents,
      isActive: checked(formData, "isActive"),
      sortOrder: sortOrder ?? 0,
    },
  };
}

export async function createPackaging(formData: FormData) {
  await requireAdmin();

  const productId = field(formData, "productId");
  const returnTo = safeReturn(formData, `/admin/catalogo/${productId}`);

  if (!UUID.test(productId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) redirect(withParam(returnTo, "error", "not_found"));

  const parsed = readPackaging(formData);
  if (!parsed.ok) {
    redirect(withParam(returnTo, "error", parsed.error));
  }

  try {
    await db.insert(productPackaging).values({
      productId,
      ...parsed.values,
    });
  } catch (error) {
    redirect(withParam(returnTo, "error", saveError(error)));
  }

  revalidateCatalog();
  redirect(withParam(returnTo, "ok", "packaging_created"));
}

export async function updatePackaging(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const productId = field(formData, "productId");
  const returnTo = safeReturn(formData, `/admin/catalogo/${productId}`);

  if (!UUID.test(id) || !UUID.test(productId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const parsed = readPackaging(formData);
  if (!parsed.ok) {
    redirect(withParam(returnTo, "error", parsed.error));
  }

  let updatedCount = 0;
  try {
    const updated = await db
      .update(productPackaging)
      .set(parsed.values)
      .where(
        and(
          eq(productPackaging.id, id),
          eq(productPackaging.productId, productId),
        ),
      )
      .returning({ id: productPackaging.id });
    updatedCount = updated.length;
  } catch (error) {
    redirect(withParam(returnTo, "error", saveError(error)));
  }

  if (updatedCount === 0) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  revalidateCatalog();
  redirect(withParam(returnTo, "ok", "packaging_updated"));
}

export async function deletePackaging(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const productId = field(formData, "productId");
  const returnTo = safeReturn(formData, `/admin/catalogo/${productId}`);

  if (!UUID.test(id) || !UUID.test(productId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  await db
    .delete(productPackaging)
    .where(
      and(
        eq(productPackaging.id, id),
        eq(productPackaging.productId, productId),
      ),
    );

  revalidateCatalog();
  redirect(withParam(returnTo, "ok", "packaging_deleted"));
}
