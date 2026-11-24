"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  IMPORT_MAX_BYTES,
  parseProductCsv,
  type ImportField,
  type ImportIssue,
  type ImportState,
  type ParsedImportRow,
} from "@/lib/product-import";

function fail(message: string, issues: ImportIssue[] = []): ImportState {
  return { status: "error", created: 0, updated: 0, message, issues };
}

function categoryKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function sqlState(error: unknown) {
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

function revalidateCatalog() {
  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath("/combos");
  revalidatePath("/admin/catalogo");
}

function insertValues(
  row: ParsedImportRow,
  categoryId: string | null,
): typeof products.$inferInsert {
  return {
    slug: row.slug,
    categoryId,
    nameEs: row.nameEs,
    nameEn: row.nameEn,
    descriptionEs: row.descriptionEs,
    descriptionEn: row.descriptionEn,
    priceUsdCents: row.priceCents,
    compareAtPriceUsdCents: row.compareAtCents,
    imageUrl: row.imageUrl,
    isActive: row.isActive,
    isAvailable: row.isAvailable,
    maxPerOrder: row.maxPerOrder,
    prepMinutes: row.prepMinutes,
    sortOrder: row.sortOrder,
  };
}

function updateValues(
  row: ParsedImportRow,
  present: ImportField[],
  categoryId: string | null,
): Partial<typeof products.$inferInsert> {
  const values: Partial<typeof products.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (present.includes("nameEs")) values.nameEs = row.nameEs;
  if (present.includes("nameEn")) values.nameEn = row.nameEn;
  if (present.includes("category")) values.categoryId = categoryId;
  if (present.includes("price")) values.priceUsdCents = row.priceCents;
  if (present.includes("compareAt")) {
    values.compareAtPriceUsdCents = row.compareAtCents;
  }
  if (present.includes("descriptionEs")) {
    values.descriptionEs = row.descriptionEs;
  }
  if (present.includes("descriptionEn")) {
    values.descriptionEn = row.descriptionEn;
  }
  if (present.includes("imageUrl")) values.imageUrl = row.imageUrl;
  if (present.includes("isAvailable")) values.isAvailable = row.isAvailable;
  if (present.includes("isActive")) values.isActive = row.isActive;
  if (present.includes("sortOrder")) values.sortOrder = row.sortOrder;
  if (present.includes("maxPerOrder")) values.maxPerOrder = row.maxPerOrder;
  if (present.includes("prepMinutes")) values.prepMinutes = row.prepMinutes;

  return values;
}

/**
 * Importa productos desde un CSV. El enlace (slug) identifica cada producto:
 * si ya existe se actualiza (solo las columnas presentes en el archivo) y si
 * no, se crea. Todo se valida antes y se escribe en una sola transacción.
 */
export async function importProducts(
  _previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  await requireAdmin();

  const file = formData.get("file");
  let text: string;

  if (file instanceof File && file.size > 0) {
    if (file.size > IMPORT_MAX_BYTES) {
      return fail("El archivo supera los 2 MB.");
    }
    text = await file.text();
  } else {
    text = String(formData.get("csv") ?? "");
  }

  if (!text.trim()) {
    return fail("Pega el contenido del CSV o elige un archivo.");
  }
  if (text.length > IMPORT_MAX_BYTES) {
    return fail("El CSV supera los 2 MB.");
  }

  const parsed = parseProductCsv(text);
  if (parsed.headerError) return fail(parsed.headerError);
  if (parsed.issues.length > 0) {
    return {
      status: "error",
      created: 0,
      updated: 0,
      message: "Corrige las filas marcadas antes de importar.",
      issues: parsed.issues,
    };
  }
  if (parsed.rows.length === 0) {
    return fail("No hay productos que importar.");
  }

  const categoryRows = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      nameEs: categories.nameEs,
    })
    .from(categories);

  const categoryByKey = new Map<string, string>();
  for (const category of categoryRows) {
    categoryByKey.set(categoryKey(category.slug), category.id);
    categoryByKey.set(categoryKey(category.nameEs), category.id);
  }

  const issues: ImportIssue[] = [];
  const prepared: { row: ParsedImportRow; categoryId: string | null }[] = [];

  for (const row of parsed.rows) {
    let categoryId: string | null = null;

    if (row.category) {
      categoryId = categoryByKey.get(categoryKey(row.category)) ?? null;
      if (!categoryId) {
        issues.push({
          line: row.line,
          message: `La categoría «${row.category}» no existe.`,
        });
        continue;
      }
    }

    prepared.push({ row, categoryId });
  }

  if (issues.length > 0) {
    return {
      status: "error",
      created: 0,
      updated: 0,
      message: "Corrige las categorías marcadas antes de importar.",
      issues,
    };
  }

  const existing = await db
    .select({ id: products.id, slug: products.slug })
    .from(products)
    .where(
      inArray(
        products.slug,
        prepared.map(({ row }) => row.slug),
      ),
    );

  const existingBySlug = new Map(
    existing.map((product) => [product.slug, product.id]),
  );

  try {
    const counts = await db.transaction(async (tx) => {
      const toInsert = prepared.filter(
        ({ row }) => !existingBySlug.has(row.slug),
      );
      const toUpdate = prepared.filter(({ row }) =>
        existingBySlug.has(row.slug),
      );

      if (toInsert.length > 0) {
        await tx
          .insert(products)
          .values(
            toInsert.map(({ row, categoryId }) =>
              insertValues(row, categoryId),
            ),
          );
      }

      for (const { row, categoryId } of toUpdate) {
        const existingId = existingBySlug.get(row.slug) as string;
        await tx
          .update(products)
          .set(updateValues(row, parsed.present, categoryId))
          .where(eq(products.id, existingId));
      }

      return { created: toInsert.length, updated: toUpdate.length };
    });

    revalidateCatalog();
    return {
      status: "ok",
      created: counts.created,
      updated: counts.updated,
      message: null,
      issues: [],
    };
  } catch (error) {
    const code = sqlState(error);

    if (code === "23505") {
      return fail(
        "Ya existe un producto con uno de esos enlaces. Vuelve a intentarlo.",
      );
    }
    if (code === "23503") {
      return fail(
        "Una categoría dejó de existir. Vuelve a cargar el archivo.",
      );
    }

    console.error("[admin-import] no se pudo importar:", error);
    return fail(
      "No se pudo completar la importación. No se guardó ningún cambio.",
    );
  }
}
