"use server";

import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const BUCKET = "product-images";
const MAX_SIZE = 4 * 1024 * 1024;
const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export type ProductImageResult =
  | { ok: true; url: string }
  | { ok: false; code: "missing" | "type" | "size" | "storage" };

/**
 * Sube la foto de un producto al bucket público. Corre con la sesión del admin,
 * así que la policy de Storage exige `authenticated`. Devuelve la URL pública
 * que se guarda en `products.image_url` al enviar el formulario.
 */
export async function uploadProductImage(
  formData: FormData,
): Promise<ProductImageResult> {
  await requireAdmin();

  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, code: "missing" };
  }
  if (file.size > MAX_SIZE) return { ok: false, code: "size" };

  const ext = EXT_BY_TYPE[file.type];
  if (!ext) return { ok: false, code: "type" };

  const supabase = await createSupabaseServerClient();
  const objectPath = `products/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error } = await supabase.storage.from(BUCKET).upload(objectPath, buffer, {
    contentType: file.type,
    cacheControl: "31536000",
    upsert: false,
  });

  if (error) {
    console.error("[product-image] storage:", error.message);
    return { ok: false, code: "storage" };
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(objectPath);
  return { ok: true, url: data.publicUrl };
}
