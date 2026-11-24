"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createProduct,
  updateProduct,
} from "@/app/actions/admin-catalog";
import {
  CheckboxField,
  Field,
  inputClass,
  textareaClass,
} from "@/components/admin/form-fields";
import { ImageField } from "@/components/admin/image-field";
import { buttonStyles } from "@/components/ui/button";
import {
  INITIAL_CATALOG_STATE,
  catalogError,
} from "@/lib/admin-catalog-form";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";

export type ProductFormValues = {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  price: string;
  compareAt: string;
  imageUrl: string;
  categoryId: string;
  maxPerOrder: string;
  prepMinutes: string;
  sortOrder: string;
  isActive: boolean;
  isAvailable: boolean;
};

export function ProductForm({
  mode,
  values,
  categories,
}: {
  mode: "create" | "edit";
  values?: ProductFormValues;
  categories: { id: string; nameEs: string; isActive: boolean }[];
}) {
  const action = mode === "create" ? createProduct : updateProduct;
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_CATALOG_STATE,
  );

  const [nameEs, setNameEs] = useState(values?.nameEs ?? "");
  const [slug, setSlug] = useState(values?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(mode === "edit");

  function handleName(value: string) {
    setNameEs(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  const backHref =
    mode === "edit" && values
      ? `/admin/catalogo/${values.id}`
      : "/admin/catalogo";

  return (
    <form
      action={formAction}
      className="space-y-7 rounded-card border border-line bg-surface p-5 sm:p-6"
    >
      {values ? <input type="hidden" name="id" value={values.id} /> : null}

      {state.error ? (
        <p
          role="alert"
          className="rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          {catalogError(state.error)}
        </p>
      ) : null}

      {state.savedAt ? (
        <p
          role="status"
          className="rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          Cambios guardados.
        </p>
      ) : null}

      <section>
        <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
          Producto
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Nombre en español" htmlFor="nameEs">
            <input
              id="nameEs"
              name="nameEs"
              required
              maxLength={80}
              value={nameEs}
              onChange={(event) => handleName(event.target.value)}
              placeholder="Arroz con pollo"
              className={inputClass}
            />
          </Field>

          <Field
            label="Nombre en inglés"
            htmlFor="nameEn"
            hint="Si lo dejas vacío se usa el español."
          >
            <input
              id="nameEn"
              name="nameEn"
              maxLength={80}
              defaultValue={values?.nameEn ?? ""}
              placeholder="Rice with chicken"
              className={inputClass}
            />
          </Field>

          <Field
            label="Enlace"
            htmlFor="slug"
            hint={
              slug ? (
                <>
                  URL: <span className="font-mono">/catalogo/{slug}</span>
                </>
              ) : (
                "Se genera desde el nombre."
              )
            }
          >
            <input
              id="slug"
              name="slug"
              maxLength={80}
              value={slug}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(event.target.value);
              }}
              placeholder="arroz-con-pollo"
              className={cn(inputClass, "font-mono text-[13px]")}
            />
          </Field>

          <Field label="Categoría" htmlFor="categoryId">
            <select
              id="categoryId"
              name="categoryId"
              defaultValue={values?.categoryId ?? ""}
              className={inputClass}
            >
              <option value="">Sin categoría</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.nameEs}
                  {category.isActive ? "" : " (inactiva)"}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <section className="border-t border-line pt-5">
        <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
          Precio y venta
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label="Precio en USD"
            htmlFor="price"
            hint="Admite coma o punto. Ej.: 3,80"
          >
            <input
              id="price"
              name="price"
              required
              inputMode="decimal"
              defaultValue={values?.price ?? ""}
              placeholder="3,80"
              className={inputClass}
            />
          </Field>

          <Field
            label="Precio anterior (oferta)"
            htmlFor="compareAt"
            hint="Opcional. Si es mayor, se muestra rebajado."
          >
            <input
              id="compareAt"
              name="compareAt"
              inputMode="decimal"
              defaultValue={values?.compareAt ?? ""}
              placeholder="4,50"
              className={inputClass}
            />
          </Field>

          <Field
            label="Máximo por pedido"
            htmlFor="maxPerOrder"
            hint="Vacío = sin límite."
          >
            <input
              id="maxPerOrder"
              name="maxPerOrder"
              inputMode="numeric"
              defaultValue={values?.maxPerOrder ?? ""}
              placeholder="10"
              className={inputClass}
            />
          </Field>

          <Field
            label="Preparación (min)"
            htmlFor="prepMinutes"
            hint="Opcional, informativo."
          >
            <input
              id="prepMinutes"
              name="prepMinutes"
              inputMode="numeric"
              defaultValue={values?.prepMinutes ?? ""}
              placeholder="20"
              className={inputClass}
            />
          </Field>

          <Field
            label="Orden"
            htmlFor="sortOrder"
            hint="Menor número aparece primero."
          >
            <input
              id="sortOrder"
              name="sortOrder"
              inputMode="numeric"
              defaultValue={values?.sortOrder ?? "0"}
              placeholder="0"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <CheckboxField
            name="isAvailable"
            label="Disponible ahora"
            hint="Si lo desmarcas, se muestra como agotado y no se puede pedir."
            defaultChecked={values?.isAvailable ?? true}
          />
          <CheckboxField
            name="isActive"
            label="Producto activo"
            hint="Si lo desmarcas, desaparece del catálogo público."
            defaultChecked={values?.isActive ?? true}
          />
        </div>
      </section>

      <section className="border-t border-line pt-5">
        <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
          Descripción
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Español" htmlFor="descriptionEs">
            <textarea
              id="descriptionEs"
              name="descriptionEs"
              maxLength={600}
              defaultValue={values?.descriptionEs ?? ""}
              placeholder="Arroz con pollo de la casa, con verduras frescas."
              className={textareaClass}
            />
          </Field>

          <Field
            label="Inglés"
            htmlFor="descriptionEn"
            hint="Opcional."
          >
            <textarea
              id="descriptionEn"
              name="descriptionEn"
              maxLength={600}
              defaultValue={values?.descriptionEn ?? ""}
              placeholder="House rice with chicken and fresh vegetables."
              className={textareaClass}
            />
          </Field>
        </div>
      </section>

      <section className="border-t border-line pt-5">
        <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
          Imagen
        </h2>
        <p className="mt-1 text-[12px] text-muted">
          La foto se guarda en el almacenamiento del proyecto y se muestra en el
          catálogo, la ficha y el carrito.
        </p>
        <div className="mt-4">
          <ImageField initialUrl={values?.imageUrl} />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button
          type="submit"
          disabled={pending}
          className={cn(buttonStyles({ size: "md" }))}
        >
          {pending
            ? "Guardando…"
            : mode === "create"
              ? "Crear producto"
              : "Guardar cambios"}
        </button>
        <Link
          href={backHref}
          className={cn(buttonStyles({ variant: "ghost", size: "md" }))}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
