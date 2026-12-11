"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createCoupon,
  updateCoupon,
} from "@/app/actions/admin-coupons";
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
import { cn } from "@/lib/utils";

export type CouponFormValues = {
  id: string;
  code: string;
  descriptionEs: string;
  descriptionEn: string;
  kind: "percent" | "fixed";
  value: string;
  bonusPoints: string;
  minSubtotal: string;
  maxDiscount: string;
  maxUses: string;
  maxUsesPerProfile: string;
  startsOn: string;
  endsOn: string;
  isActive: boolean;
};

const COUPON_ERRORS: Record<string, string> = {
  code: "El código debe tener entre 3 y 32 caracteres: letras, números, guion o guion bajo.",
  code_taken: "Ya existe un cupón con ese código.",
  description: "Las descripciones no pueden superar los 300 caracteres.",
  kind: "Elige si el descuento es un porcentaje o un importe fijo.",
  value: "Revisa el valor: porcentaje entre 1 y 90, o importe válido.",
  limits: "Revisa los límites de uso: deben ser números enteros válidos.",
  dates: "Revisa las fechas: la salida no puede ser anterior a la entrada.",
};

function errorMessage(code: string) {
  return COUPON_ERRORS[code] ?? catalogError(code);
}

export function CouponForm({
  mode,
  values,
}: {
  mode: "create" | "edit";
  values?: CouponFormValues;
}) {
  const action = mode === "create" ? createCoupon : updateCoupon;
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_CATALOG_STATE,
  );
  const [code, setCode] = useState(values?.code ?? "");
  const [kind, setKind] = useState<"percent" | "fixed">(
    values?.kind ?? "percent",
  );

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
          <Field
            label="Código"
            htmlFor="code"
            hint="Se guarda en mayúsculas. Ejemplo: BIENVENIDO10."
          >
            <input
              id="code"
              name="code"
              required
              maxLength={32}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.toUpperCase().replace(/\s+/g, ""))
              }
              placeholder="BIENVENIDO10"
              className={cn(inputClass, "font-mono uppercase tracking-wide")}
            />
          </Field>

          <Field
            label="Tipo de descuento"
            htmlFor="kind"
            hint="Porcentaje sobre el subtotal o importe fijo en USD."
          >
            <select
              id="kind"
              name="kind"
              value={kind}
              onChange={(event) =>
                setKind(event.target.value === "fixed" ? "fixed" : "percent")
              }
              className={inputClass}
            >
              <option value="percent">Porcentaje</option>
              <option value="fixed">Importe fijo</option>
            </select>
          </Field>

          <Field
            label={kind === "percent" ? "Descuento (%)" : "Descuento USD"}
            htmlFor="value"
            hint={
              kind === "percent"
                ? "Entre 1 y 90."
                : "Importe que se resta al subtotal."
            }
          >
            <input
              key={kind}
              id="value"
              name="value"
              required
              inputMode={kind === "percent" ? "numeric" : "decimal"}
              defaultValue={values?.value ?? ""}
              placeholder={kind === "percent" ? "10" : "5.00"}
              className={inputClass}
            />
          </Field>

          <Field
            label="Puntos extra"
            htmlFor="bonusPoints"
            hint="Puntos fijos que suma este cupón al pedido. Se acumulan con la oferta y se topan en el admin."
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

          <Field
            label="Compra mínima USD"
            htmlFor="minSubtotal"
            hint="Subtotal mínimo para aplicar el cupón. Déjalo en 0 sin mínimo."
          >
            <input
              id="minSubtotal"
              name="minSubtotal"
              inputMode="decimal"
              defaultValue={values?.minSubtotal ?? "0"}
              placeholder="0.00"
              className={inputClass}
            />
          </Field>

          <Field
            label="Tope de descuento USD"
            htmlFor="maxDiscount"
            hint="Opcional. Útil para cupones de porcentaje."
          >
            <input
              id="maxDiscount"
              name="maxDiscount"
              inputMode="decimal"
              defaultValue={values?.maxDiscount ?? ""}
              placeholder="Sin tope"
              className={inputClass}
            />
          </Field>

          <Field
            label="Usos totales"
            htmlFor="maxUses"
            hint="Opcional. Vacío = sin límite global."
          >
            <input
              id="maxUses"
              name="maxUses"
              inputMode="numeric"
              defaultValue={values?.maxUses ?? ""}
              placeholder="Sin límite"
              className={inputClass}
            />
          </Field>

          <Field
            label="Usos por cliente"
            htmlFor="maxUsesPerProfile"
            hint="Cuántas veces puede usarlo la misma cuenta."
          >
            <input
              id="maxUsesPerProfile"
              name="maxUsesPerProfile"
              inputMode="numeric"
              defaultValue={values?.maxUsesPerProfile ?? "1"}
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
              maxLength={300}
              defaultValue={values?.descriptionEs ?? ""}
              placeholder="Para quién es y qué incluye."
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
              maxLength={300}
              defaultValue={values?.descriptionEn ?? ""}
              placeholder="Who it is for and what it includes."
              className={textareaClass}
            />
          </Field>
        </div>

        <div className="mt-4">
          <CheckboxField
            name="isActive"
            label="Cupón activo"
            hint="Si lo desactivas, deja de aceptarse aunque esté dentro de las fechas."
            defaultChecked={values?.isActive ?? true}
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <Link
          href={values ? `/admin/cupones/${values.id}` : "/admin/cupones"}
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
              ? "Crear cupón"
              : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
