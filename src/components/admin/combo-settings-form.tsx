"use client";

import { useActionState } from "react";
import { saveComboSettings } from "@/app/actions/admin-combos";
import { Field, inputClass } from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import {
  INITIAL_CATALOG_STATE,
  catalogError,
} from "@/lib/admin-catalog-form";
import { cn } from "@/lib/utils";

export function ComboSettingsForm({
  customDiscountPercent,
  customMinProducts,
  customMaxProducts,
}: {
  customDiscountPercent: string;
  customMinProducts: string;
  customMaxProducts: string;
}) {
  const [state, formAction, pending] = useActionState(
    saveComboSettings,
    INITIAL_CATALOG_STATE,
  );

  return (
    <form
      action={formAction}
      className="rounded-card border border-line bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[20px] font-semibold tracking-tight text-ink">
            Combos personalizados
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Reglas para cuando el cliente arma su propio combo desde el catálogo.
            El descuento se aplica a la suma de productos.
          </p>
        </div>
        <span className="rounded-full border border-line bg-cream px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
          Regla global
        </span>
      </div>

      {state.error ? (
        <p className="mt-3 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand">
          {catalogError(state.error)}
        </p>
      ) : null}

      {state.savedAt ? (
        <p className="mt-3 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
          Reglas guardadas.
        </p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-[140px_140px_140px_auto] sm:items-end">
        <Field label="Descuento (%)" htmlFor="customDiscountPercent">
          <input
            id="customDiscountPercent"
            name="customDiscountPercent"
            inputMode="numeric"
            defaultValue={customDiscountPercent}
            className={inputClass}
          />
        </Field>

        <Field label="Mín. productos" htmlFor="customMinProducts">
          <input
            id="customMinProducts"
            name="customMinProducts"
            inputMode="numeric"
            defaultValue={customMinProducts}
            className={inputClass}
          />
        </Field>

        <Field label="Máx. productos" htmlFor="customMaxProducts">
          <input
            id="customMaxProducts"
            name="customMaxProducts"
            inputMode="numeric"
            defaultValue={customMaxProducts}
            className={inputClass}
          />
        </Field>

        <button
          type="submit"
          disabled={pending}
          className={cn(buttonStyles({ variant: "outline", size: "sm" }), "mb-0.5")}
        >
          {pending ? "Guardando…" : "Guardar reglas"}
        </button>
      </div>
    </form>
  );
}
