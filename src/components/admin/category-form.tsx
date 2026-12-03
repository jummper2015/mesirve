"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createCategory,
  updateCategory,
} from "@/app/actions/admin-catalog";
import {
  Field,
  CheckboxField,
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

export type CategoryFormValues = {
  id: string;
  nameEs: string;
  nameEn: string;
  slug: string;
  descriptionEs: string;
  descriptionEn: string;
  coverImageUrl: string;
  icon: string;
  sortOrder: string;
  isActive: boolean;
};

export function CategoryForm({
  mode,
  values,
}: {
  mode: "create" | "edit";
  values?: CategoryFormValues;
}) {
  const action = mode === "create" ? createCategory : updateCategory;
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
      ? `/admin/categorias/${values.id}`
      : "/admin/categorias";

  return (
    <form
      action={formAction}
      className="space-y-5 rounded-card border border-line bg-surface p-5 sm:p-6"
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

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          Portada de la categoría
        </p>
        <p className="mb-2 mt-1 text-[11.5px] leading-relaxed text-muted">
          Se muestra como fondo del hero en la pantalla de esta categoría. Usa
          una foto horizontal (16:9 o similar).
        </p>
        <ImageField
          initialUrl={values?.coverImageUrl}
          name="coverImageUrl"
          alt="Portada de la categoría"
          emptyLabel="Sin portada: se usa la primera foto de un producto de la categoría."
          hint="JPG, PNG, WebP o AVIF hasta 4 MB. Si no hay portada, el hero usa la primera foto visible de la categoría; si tampoco hay fotos, el arte de la casa."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre en español" htmlFor="nameEs">
          <input
            id="nameEs"
            name="nameEs"
            required
            maxLength={80}
            value={nameEs}
            onChange={(event) => handleName(event.target.value)}
            placeholder="Platos"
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
            placeholder="Dishes"
            className={inputClass}
          />
        </Field>

        <Field
          label="Descripción en español"
          htmlFor="descriptionEs"
          hint="Texto corto que aparece en el hero de la categoría."
          className="sm:col-span-2"
        >
          <textarea
            id="descriptionEs"
            name="descriptionEs"
            maxLength={600}
            defaultValue={values?.descriptionEs ?? ""}
            placeholder="Productos frescos y listos para compartir."
            className={textareaClass}
          />
        </Field>

        <Field
          label="Descripción en inglés"
          htmlFor="descriptionEn"
          hint="Si lo dejas vacío se usa el español."
          className="sm:col-span-2"
        >
          <textarea
            id="descriptionEn"
            name="descriptionEn"
            maxLength={600}
            defaultValue={values?.descriptionEn ?? ""}
            placeholder="Fresh products ready to share."
            className={textareaClass}
          />
        </Field>

        <Field
          label="Enlace"
          htmlFor="slug"
          hint={
            slug ? (
              <>
                URL: <span className="font-mono">/catalogo?categoria={slug}</span>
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
            placeholder="platos"
            className={cn(inputClass, "font-mono text-[13px]")}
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

        <Field
          label="Icono"
          htmlFor="icon"
          hint="Opcional. Usa un nombre de Lucide: utensils, cake, beef, fish, coffee, cookie, gift…"
          className="sm:col-span-2"
        >
          <input
            id="icon"
            name="icon"
            list="category-icons"
            maxLength={40}
            defaultValue={values?.icon ?? ""}
            placeholder="utensils"
            className={inputClass}
          />
          <datalist id="category-icons">
            {[
              "utensils",
              "cupsoda",
              "candy",
              "package",
              "cake",
              "beef",
              "fish",
              "coffee",
              "croissant",
              "cookie",
              "gift",
            ].map((icon) => (
              <option key={icon} value={icon} />
            ))}
          </datalist>
        </Field>
      </div>

      <CheckboxField
        name="isActive"
        label="Categoría activa"
        hint="Si la desactivas, desaparece del catálogo público y del filtro."
        defaultChecked={values?.isActive ?? true}
      />

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button
          type="submit"
          disabled={pending}
          className={cn(buttonStyles({ size: "md" }))}
        >
          {pending
            ? "Guardando…"
            : mode === "create"
              ? "Crear categoría"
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
