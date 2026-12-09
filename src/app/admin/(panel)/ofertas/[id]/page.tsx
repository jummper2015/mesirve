import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteOffer } from "@/app/actions/admin-offers";
import { DeleteEntityButton } from "@/components/admin/delete-entity-button";
import { OfferForm } from "@/components/admin/offer-form";
import { OfferProductsForm } from "@/components/admin/offer-products-form";
import { getAdminOffer, getOfferProductOptions } from "@/lib/admin-offers";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = { title: "Editar oferta" };

const ERRORS: Record<string, string> = {
  not_found: "No encontramos esta oferta. Puede que ya se haya eliminado.",
  name: "Revisa los títulos y descripciones: no pueden quedar vacíos ni ser demasiado largos.",
  slug: "El enlace no es válido.",
  slug_taken: "Ya existe otra oferta con ese enlace.",
  discount_kind: "Elige si el descuento es un porcentaje o un importe fijo.",
  discount: "Revisa el descuento: porcentaje entre 1 y 90, o importe válido.",
  points: "El multiplicador de puntos debe estar entre 1 y 10.",
  dates: "Revisa las fechas: la salida no puede ser anterior a la entrada.",
  number: "Revisa el orden: debe ser un número entero.",
  product: "Alguno de los productos seleccionados ya no existe.",
  unknown: "No se pudo guardar el cambio. Inténtalo de nuevo.",
};

const OK: Record<string, string> = {
  created: "Oferta creada. Ahora elige los productos que entran.",
  products_saved: "Productos de la oferta actualizados.",
};

export default async function AdminOfferDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [offer, productOptions, { ok, error }] = await Promise.all([
    getAdminOffer(id),
    getOfferProductOptions(),
    searchParams,
  ]);

  if (!offer) notFound();

  const returnTo = `/admin/ofertas/${offer.id}`;

  return (
    <div>
      <Link
        href="/admin/ofertas"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Ofertas
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            Comercio
          </p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
            {offer.titleEs}
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            /ofertas#{offer.slug} · {offer.startsOn} → {offer.endsOn} ·{" "}
            {offer.productCount} productos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/ofertas#${offer.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink"
          >
            <ExternalLink className="size-3.5" strokeWidth={1.9} />
            Ver en la tienda
          </Link>
          <DeleteEntityButton
            action={deleteOffer}
            id={offer.id}
            returnTo="/admin/ofertas"
            title="Eliminar oferta"
            description="Se eliminarán sus precios especiales. Los pedidos ya creados conservan el precio con el que se compraron."
          />
        </div>
      </div>

      {error && ERRORS[error] ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          {ERRORS[error]}
        </p>
      ) : null}

      {ok && OK[ok] ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          {OK[ok]}
        </p>
      ) : null}

      <div className="mt-6">
        <OfferForm
          mode="edit"
          values={{
            id: offer.id,
            slug: offer.slug,
            titleEs: offer.titleEs,
            titleEn: offer.titleEn,
            descriptionEs: offer.descriptionEs ?? "",
            descriptionEn: offer.descriptionEn ?? "",
            discountKind: offer.discountKind,
            discountValue:
              offer.discountKind === "percent"
                ? String(offer.discountValue / 100)
                : (offer.discountValue / 100).toFixed(2),
            pointsMultiplier: String(offer.pointsMultiplier),
            startsOn: offer.startsOn,
            endsOn: offer.endsOn,
            sortOrder: String(offer.sortOrder),
            isActive: offer.isActive,
          }}
        />
      </div>

      <div className="mt-6">
        <OfferProductsForm
          offerId={offer.id}
          products={productOptions}
          selectedIds={offer.productIds}
          returnTo={returnTo}
        />
      </div>
    </div>
  );
}
