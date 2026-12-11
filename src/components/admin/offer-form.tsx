"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createOffer,
  updateOffer,
} from "@/app/actions/admin-offers";
import {
  CheckboxField,
  Field,
  inputClass,
  textareaClass,
} from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import {
  INITIAL_CATALOG_STATE,
  catalogError,
} from "@/lib/admin-catalog-form";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";

export type OfferFormValues = {
  id: string;
  slug: string;
  titleEs: string;
  titleEn: string;
  descriptionEs: string;
  descriptionEn: string;
  discountKind: "percent" | "fixed";
  discountValue: string;
  bonusPoints: string;
  startsOn: string;
  endsOn: string;
  sortOrder: string;
  isActive: boolean;
};

const OFFER_ERRORS: Record<string, string> = {
  discount_kind: "Elige si el descuento es un porcentaje o un importe fijo.",
  discount: "Revisa el descuento: porcentaje entre 1 y 90, o importe válido.",
  points: "Los puntos extra deben ser un entero entre 0 y 100.",
  dates: "Revisa las fechas: la salida no puede ser anterior a la entrada.",
};

function errorMessage(code: string) {
  return OFFER_ERRORS[code] ?? catalogError(code);
}

export function OfferForm({
  mode,
  values,
}: {
  mode: "create" | "edit";
  values?: OfferFormValues;
}) {
  const action = mode === "create" ? createOffer : updateOffer;
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_CATALOG_STATE,
  );

  const [titleEs, setTitleEs] = useState(values?.titleEs ?? "");
  const [slug, setSlug] = useState(values?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [discountKind, setDiscountKind] = useState<"percent" | "fixed">(
    values?.discountKind ?? "percent",
  );

  function handleTitle(value: string) {
    setTitleEs(value);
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título en español" htmlFor="titleEs">
            <input
              id="titleEs"
              name="titleEs"
              required
              maxLength={90}
              value={titleEs}
              onChange={(event) => handleTitle(event.target.value)}
              placeholder="Semana del café"
              className={inputClass}
            />
          </Field>

          <Field
            label="Título en inglés"
            htmlFor="titleEn"
            hint="Si lo dejas vacío se usa el español."
          >
            <input
              id="titleEn"
              name="titleEn"
              maxLength={90}
              defaultValue={values?.titleEn ?? ""}
              placeholder="Coffee week"
              className={inputClass}
            />
          </Field>

          <Field
            label="Enlace"
            htmlFor="slug"
            hint={
              slug ? (
                <>
                  URL: <span className="font-mono">/ofertas#{slug}</span>
                </>
              ) : (
                "Se genera desde el título."
              )
            }
          >
            <input
              id="slug"
              name="slug"
              maxLength={90}
              value={slug}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(slugify(event.target.value));
              }}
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
            label="Tipo de descuento"
            htmlFor="discountKind"
            hint="Porcentaje sobre el precio de catálogo o importe fijo en USD."
          >
            <select
              id="discountKind"
              name="discountKind"
              value={discountKind}
              onChange={(event) =>
                setDiscountKind(
                  event.target.value === "fixed" ? "fixed" : "percent",
                )
              }
              className={inputClass}
            >
              <option value="percent">Porcentaje</option>
              <option value="fixed">Importe fijo</option>
            </select>
          </Field>

          <Field
            label={discountKind === "percent" ? "Descuento (%)" : "Descuento USD"}
            htmlFor="discountValue"
            hint={
              discountKind === "percent"
                ? "Entre 1 y 90."
                : "Importe que se resta al precio de catálogo."
            }
          >
            <input
              key={discountKind}
              id="discountValue"
              name="discountValue"
              required
              inputMode={discountKind === "percent" ? "numeric" : "decimal"}
              defaultValue={values?.discountValue ?? ""}
              placeholder={discountKind === "percent" ? "15" : "3.00"}
              className={inputClass}
            />
          </Field>

          <Field
            label="Puntos extra"
            htmlFor="bonusPoints"
            hint="Puntos fijos que suma esta oferta al pedido. Se acumulan con el cupón y se topan en el admin."
          >
            <input
              id="bonusPoints"
              name="bonusPoints"
              inputMode="numeric"
              min={0}
              max={100}
              defaultValue={values?.bonusPoints ?? "0"}
              className={inputClass}
            />
          </Field>

          <Field label="Empieza" htmlFor="startsOn">
            <input
              id="startsOn"
              name="startsOn"
              type="date"
              required
              defaultValue={values?.startsOn ?? ""}
              className={inputClass}
            />
          </Field>

          <Field label="Termina" htmlFor="endsOn">
            <input
              id="endsOn"
              name="endsOn"
              type="date"
              required
              defaultValue={values?.endsOn ?? ""}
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
              placeholder="Qué productos entran y por qué es una buena compra."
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
              placeholder="What is included and why it is a good buy."
              className={textareaClass}
            />
          </Field>
        </div>

        <div className="mt-4">
          <CheckboxField
            name="isActive"
            label="Oferta activa"
            hint="Si la desactivas, se oculta aunque las fechas estén vigentes."
            defaultChecked={values?.isActive ?? true}
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <Link
          href={values ? `/admin/ofertas/${values.id}` : "/admin/ofertas"}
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
              ? "Crear oferta"
              : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
