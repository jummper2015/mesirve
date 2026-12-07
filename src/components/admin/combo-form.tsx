"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createCombo,
  updateCombo,
} from "@/app/actions/admin-combos";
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

export type ComboFormValues = {
  id: string;
  slug: string;
  kind: "house" | "builder";
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  price: string;
  discountPercent: string;
  maxExtras: string;
  imageUrl: string;
  sortOrder: string;
  allowExtras: boolean;
  isActive: boolean;
  isAvailable: boolean;
};

const COMBO_ERRORS: Record<string, string> = {
  kind: "Elige si el combo es de la casa o armable.",
  discount: "El descuento debe ser un entero entre 0 y 50.",
  extras: "El máximo de extras debe estar entre 0 y 30.",
};

function errorMessage(code: string) {
  return COMBO_ERRORS[code] ?? catalogError(code);
}

export function ComboForm({
  mode,
  values,
}: {
  mode: "create" | "edit";
  values?: ComboFormValues;
}) {
  const action = mode === "create" ? createCombo : updateCombo;
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_CATALOG_STATE,
  );

  const [nameEs, setNameEs] = useState(values?.nameEs ?? "");
  const [slug, setSlug] = useState(values?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [kind, setKind] = useState<"house" | "builder">(
    values?.kind ?? "house",
  );

  function handleName(value: string) {
    setNameEs(value);
    if (!slugTouched) setSlug(slugify(value));
  }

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
          {errorMessage(state.error)}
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
          Combo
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
              placeholder="Combo familiar"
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
              placeholder="Family combo"
              className={inputClass}
            />
          </Field>

          <Field
            label="Enlace"
            htmlFor="slug"
            hint={
              slug ? (
                <>
                  URL: <span className="font-mono">/combos/{slug}</span>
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
                setSlug(slugify(event.target.value));
              }}
              className={inputClass}
            />
          </Field>

          <Field
            label="Tipo"
            htmlFor="kind"
            hint="Casa: precio fijo. Armable: el cliente elige opciones por espacio."
          >
            <select
              id="kind"
              name="kind"
              value={kind}
              onChange={(event) =>
                setKind(event.target.value === "builder" ? "builder" : "house")
              }
              className={inputClass}
            >
              <option value="house">Combo de la casa</option>
              <option value="builder">Combo armable</option>
            </select>
          </Field>

          <Field label="Precio USD" htmlFor="price" hint="Precio final que paga el cliente.">
            <input
              id="price"
              name="price"
              required
              inputMode="decimal"
              defaultValue={values?.price ?? ""}
              placeholder="24.50"
              className={inputClass}
            />
          </Field>

          <Field
            label="Descuento en combo armable (%)"
            htmlFor="discountPercent"
            hint="Solo se aplica al precio de combos tipo armable. 0 = sin descuento."
          >
            <input
              id="discountPercent"
              name="discountPercent"
              inputMode="numeric"
              defaultValue={values?.discountPercent ?? "0"}
              className={inputClass}
            />
          </Field>

          <Field
            label="Máximo de extras"
            htmlFor="maxExtras"
            hint="Cuántos productos adicionales puede sumar el cliente."
          >
            <input
              id="maxExtras"
              name="maxExtras"
              inputMode="numeric"
              defaultValue={values?.maxExtras ?? "10"}
              className={inputClass}
            />
          </Field>

          <Field label="Orden" htmlFor="sortOrder">
            <input
              id="sortOrder"
              name="sortOrder"
              inputMode="numeric"
              defaultValue={values?.sortOrder ?? "0"}
              className={inputClass}
            />
          </Field>

          <Field
            label="Descripción en español"
            htmlFor="descriptionEs"
            className="sm:col-span-2"
          >
            <textarea
              id="descriptionEs"
              name="descriptionEs"
              maxLength={700}
              defaultValue={values?.descriptionEs ?? ""}
              placeholder="Qué incluye y para cuántas personas."
              className={textareaClass}
            />
          </Field>

          <Field
            label="Descripción en inglés"
            htmlFor="descriptionEn"
            className="sm:col-span-2"
          >
            <textarea
              id="descriptionEn"
              name="descriptionEn"
              maxLength={700}
              defaultValue={values?.descriptionEn ?? ""}
              placeholder="What it includes and how many people it serves."
              className={textareaClass}
            />
          </Field>
        </div>

        <div className="mt-4">
          <ImageField
            initialUrl={values?.imageUrl}
            alt="Vista previa del combo"
            emptyLabel="Sin foto: se usa el arte de la casa."
            hint="JPG, PNG, WebP o AVIF hasta 4 MB. También puedes pegar una URL."
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <CheckboxField
            name="allowExtras"
            label="Permitir extras"
            hint="El cliente puede agregar productos al combo."
            defaultChecked={values?.allowExtras ?? true}
          />
          <CheckboxField
            name="isAvailable"
            label="Disponible"
            hint="Si lo desactivas, aparece agotado."
            defaultChecked={values?.isAvailable ?? true}
          />
          <CheckboxField
            name="isActive"
            label="Visible en la tienda"
            hint="Si lo desactivas, se oculta del catálogo."
            defaultChecked={values?.isActive ?? true}
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <Link
          href={values ? `/admin/combos/${values.id}` : "/admin/combos"}
          className={cn(buttonStyles({ variant: "ghost", size: "sm" }))}
        >
          Volver
        </Link>
        <button
          type="submit"
          disabled={pending}
          className={cn(buttonStyles({ size: "sm" }))}
        >
          {pending
            ? "Guardando…"
            : mode === "create"
              ? "Crear combo"
              : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
