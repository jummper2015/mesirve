import { buildTemplateCsv } from "@/lib/product-import";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Plantilla CSV como descarga real del servidor (sin depender de Blob). */
export async function GET() {
  await requireAdmin();

  return new Response(buildTemplateCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="mesirve-plantilla-productos.csv"',
      "Cache-Control": "no-store",
    },
  });
}
