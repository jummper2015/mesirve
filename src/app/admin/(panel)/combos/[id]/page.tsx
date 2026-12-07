import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCombo } from "@/app/actions/admin-combos";
import { ComboForm } from "@/components/admin/combo-form";
import { ComboItemsEditor } from "@/components/admin/combo-items-editor";
import { ComboSlotsEditor } from "@/components/admin/combo-slots-editor";
import { DeleteEntityButton } from "@/components/admin/delete-entity-button";
import {
  getAdminCombo,
  getAdminComboItems,
  getAdminComboSlots,
  getComboProductOptions,
} from "@/lib/admin-combos";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = { title: "Editar combo" };

const ERRORS: Record<string, string> = {
  not_found: "No encontramos este combo. Puede que ya se haya eliminado.",
  combo_has_orders:
    "Este combo tiene pedidos asociados. En lugar de borrarlo, se ocultó y se marcó como agotado para conservar el historial.",
  name: "Revisa los nombres: no pueden quedar vacíos ni ser demasiado largos.",
  kind: "Elige si el combo es de la casa o armable.",
  price: "Revisa el precio. Usa un formato como 12,50 o 12.50.",
  discount: "El descuento debe ser un entero entre 0 y 50.",
  extras: "El máximo de extras debe estar entre 0 y 30.",
  number: "Revisa los números: deben ser enteros dentro del rango.",
  url: "La URL de la imagen no es válida.",
  product: "El producto elegido no existe o no está disponible.",
  variant: "La variante elegida no pertenece a ese producto.",
  label: "Escribe un nombre de espacio de hasta 80 caracteres.",
  slug_taken: "Ya existe otro combo con ese enlace.",
  unknown: "No se pudo guardar el cambio. Inténtalo de nuevo.",
};

const OK_MESSAGES: Record<string, string> = {
  created: "Combo creado. Ya aparece en la tienda si está visible y disponible.",
  item_added: "Producto añadido al combo.",
  item_updated: "Producto actualizado.",
  item_deleted: "Producto quitado del combo.",
  slot_added: "Espacio añadido.",
  slot_updated: "Espacio actualizado.",
  slot_deleted: "Espacio eliminado.",
  option_added: "Opción añadida al espacio.",
  option_deleted: "Opción eliminada.",
  combo_deleted: "Combo eliminado.",
};

export default async function EditComboPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [combo, items, slots, products, { ok, error }] = await Promise.all([
    getAdminCombo(id),
    getAdminComboItems(id),
    getAdminComboSlots(id),
    getComboProductOptions(),
    searchParams,
  ]);

  if (!combo) notFound();

  const returnTo = `/admin/combos/${combo.id}`;

  return (
    <div className="mx-auto max-w-[1000px]">
      <Link
        href="/admin/combos"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} />
        Combos
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
            {combo.nameEs}
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            <span className="font-mono">{combo.slug}</span> ·{" "}
            {combo.kind === "house" ? "Combo de la casa" : "Combo armable"} ·{" "}
            {combo.orderCount} pedidos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/combos`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[12px] font-medium text-muted transition-colors hover:border-ink/20 hover:text-ink"
          >
            Ver en la tienda
            <ExternalLink className="size-3.5" strokeWidth={1.8} />
          </a>
          <DeleteEntityButton
            action={deleteCombo}
            id={combo.id}
            returnTo={returnTo}
            title={`¿Eliminar ${combo.nameEs}?`}
            description="Si el combo tiene pedidos, no se borrará: se ocultará y quedará agotado para conservar el historial. Si no tiene pedidos, se elimina de forma permanente."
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

      {ok && OK_MESSAGES[ok] ? (
        <p
          role="status"
          className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          {OK_MESSAGES[ok]}
        </p>
      ) : null}

      <div className="mt-6">
        <ComboForm
          mode="edit"
          values={{
            id: combo.id,
            slug: combo.slug,
            kind: combo.kind,
            nameEs: combo.nameEs,
            nameEn: combo.nameEn,
            descriptionEs: combo.descriptionEs ?? "",
            descriptionEn: combo.descriptionEn ?? "",
            price: (combo.priceUsdCents / 100).toFixed(2),
            discountPercent: String(combo.discountBps / 100),
            maxExtras: String(combo.maxExtras),
            imageUrl: combo.imageUrl ?? "",
            sortOrder: String(combo.sortOrder),
            allowExtras: combo.allowExtras,
            isActive: combo.isActive,
            isAvailable: combo.isAvailable,
          }}
        />
      </div>

      {combo.kind === "house" ? (
        <div className="mt-6">
          <ComboItemsEditor
            comboId={combo.id}
            comboPriceCents={combo.priceUsdCents}
            items={items}
            products={products}
            returnTo={returnTo}
          />
        </div>
      ) : null}

      {combo.kind === "builder" ? (
        <div className="mt-6">
          <ComboSlotsEditor
            comboId={combo.id}
            slots={slots}
            products={products}
            returnTo={returnTo}
          />
        </div>
      ) : null}
    </div>
  );
}
