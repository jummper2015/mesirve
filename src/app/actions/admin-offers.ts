"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { offerProducts, offers, products } from "@/db/schema";
import type { CatalogFormState } from "@/lib/admin-catalog-form";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/slug";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LIMITS = {
  name: 90,
  slug: 90,
  description: 700,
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
  if (!/^\d{1,6}$/.test(raw)) return undefined;
  const value = Number(raw);
  if (value < min || value > max) return undefined;
  return value;
}

function parsePriceCents(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  if (!Number.isFinite(cents) || cents < 1 || cents > 1_000_000) return null;
  return cents;
}

function validIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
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
  console.error("[admin-ofertas] no se pudo guardar:", error);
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

function revalidateOffers() {
  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath("/combos");
  revalidatePath("/ofertas");
  revalidatePath("/admin/ofertas");
}

type OfferValues = {
  slug: string;
  titleEs: string;
  titleEn: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  discountKind: "percent" | "fixed";
  discountValue: number;
  pointsMultiplier: number;
  startsOn: string;
  endsOn: string;
  isActive: boolean;
  sortOrder: number;
};

function readOffer(formData: FormData): Result<OfferValues> {
  const titleEs = field(formData, "titleEs");
  if (!titleEs || titleEs.length > LIMITS.name) {
    return { ok: false, error: "name" };
  }

  const titleEn = field(formData, "titleEn") || titleEs;
  const slug = slugify(field(formData, "slug") || titleEs);
  if (!slug || slug.length > LIMITS.slug) {
    return { ok: false, error: "slug" };
  }

  const descriptionEs = field(formData, "descriptionEs");
  const descriptionEn = field(formData, "descriptionEn");
  if (
    descriptionEs.length > LIMITS.description ||
    descriptionEn.length > LIMITS.description
  ) {
    return { ok: false, error: "name" };
  }

  const kind = field(formData, "discountKind");
  if (kind !== "percent" && kind !== "fixed") {
    return { ok: false, error: "discount_kind" };
  }

  const rawValue = field(formData, "discountValue");
  let discountValue: number | null = null;

  if (kind === "percent") {
    if (!/^\d{1,2}$/.test(rawValue)) return { ok: false, error: "discount" };
    const percent = Number(rawValue);
    if (percent < 1 || percent > 90) return { ok: false, error: "discount" };
    discountValue = percent * 100;
  } else {
    discountValue = parsePriceCents(rawValue);
    if (discountValue === null) return { ok: false, error: "discount" };
  }

  const pointsMultiplier = optionalInt(
    field(formData, "pointsMultiplier") || "1",
    1,
    10,
  );
  if (pointsMultiplier === undefined || pointsMultiplier === null) {
    return { ok: false, error: "points" };
  }

  const startsOn = field(formData, "startsOn");
  const endsOn = field(formData, "endsOn");
  if (!validIsoDate(startsOn) || !validIsoDate(endsOn) || startsOn > endsOn) {
    return { ok: false, error: "dates" };
  }

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 9999);
  if (sortOrder === undefined) return { ok: false, error: "number" };

  return {
    ok: true,
    values: {
      slug,
      titleEs,
      titleEn,
      descriptionEs: descriptionEs || null,
      descriptionEn: descriptionEn || null,
      discountKind: kind,
      discountValue,
      pointsMultiplier,
      startsOn,
      endsOn,
      isActive: checked(formData, "isActive"),
      sortOrder: sortOrder ?? 0,
    },
  };
}

export async function createOffer(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const parsed = readOffer(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  let id: string;
  try {
    const [row] = await db
      .insert(offers)
      .values(parsed.values)
      .returning({ id: offers.id });
    id = row.id;
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateOffers();
  redirect(`/admin/ofertas/${id}?ok=created`);
}

export async function updateOffer(
  _previous: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  await requireAdmin();

  const id = field(formData, "id");
  if (!UUID.test(id)) return { error: "not_found", savedAt: null };

  const parsed = readOffer(formData);
  if (!parsed.ok) return { error: parsed.error, savedAt: null };

  try {
    const updated = await db
      .update(offers)
      .set({ ...parsed.values, updatedAt: new Date() })
      .where(eq(offers.id, id))
      .returning({ id: offers.id });

    if (updated.length === 0) return { error: "not_found", savedAt: null };
  } catch (error) {
    return { error: saveError(error), savedAt: null };
  }

  revalidateOffers();
  return { error: null, savedAt: Date.now() };
}

export async function toggleOfferActive(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isActive: offers.isActive })
      .from(offers)
      .where(eq(offers.id, id))
      .limit(1);

    if (row) {
      await db
        .update(offers)
        .set({ isActive: !row.isActive, updatedAt: new Date() })
        .where(eq(offers.id, id));
      revalidateOffers();
    }
  }

  redirect(safeReturn(formData, "/admin/ofertas"));
}

export async function deleteOffer(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  const returnTo = "/admin/ofertas";
  if (!UUID.test(id)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  await db.delete(offers).where(eq(offers.id, id));
  revalidateOffers();
  redirect(withParam(returnTo, "ok", "offer_deleted"));
}

export async function saveOfferProducts(formData: FormData) {
  await requireAdmin();

  const offerId = field(formData, "offerId");
  const returnTo = safeReturn(formData, `/admin/ofertas/${offerId}`);

  if (!UUID.test(offerId)) {
    redirect(withParam(returnTo, "error", "not_found"));
  }

  const [offer] = await db
    .select({ id: offers.id })
    .from(offers)
    .where(eq(offers.id, offerId))
    .limit(1);
  if (!offer) redirect(withParam(returnTo, "error", "not_found"));

  const ids = [
    ...new Set(
      formData
        .getAll("productIds")
        .map((value) => String(value))
        .filter((value) => UUID.test(value)),
    ),
  ];

  if (ids.length > 300) {
    redirect(withParam(returnTo, "error", "product"));
  }

  if (ids.length > 0) {
    const found = await db
      .select({ id: products.id })
      .from(products)
      .where(inArray(products.id, ids));

    if (found.length !== ids.length) {
      redirect(withParam(returnTo, "error", "product"));
    }
  }

  await db.transaction(async (tx) => {
    await tx.delete(offerProducts).where(eq(offerProducts.offerId, offerId));
    if (ids.length > 0) {
      await tx
        .insert(offerProducts)
        .values(ids.map((productId) => ({ offerId, productId })));
    }
  });

  revalidateOffers();
  redirect(withParam(returnTo, "ok", "products_saved"));
}
