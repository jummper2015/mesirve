"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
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

/* -------------------------------------------------------------------------- */
/* Categorías                                                                 */
/* -------------------------------------------------------------------------- */

type CategoryValues = {
  slug: string;
  nameEs: string;
  nameEn: string;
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
