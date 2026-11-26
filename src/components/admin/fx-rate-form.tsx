"use client";

import { useActionState } from "react";
import { saveFxRate } from "@/app/actions/admin-operations";
import {
  Field,
  inputClass,
} from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import type { AdminCurrency } from "@/lib/admin-operations";
import {
  INITIAL_OPERATION_STATE,
  operationError,
} from "@/lib/admin-operations-form";
import { cn } from "@/lib/utils";

export function FxRateForm({
  currencies,
  today,
}: {
  currencies: AdminCurrency[];
  today: string;
}) {
  const [state, formAction, pending] = useActionState(
    saveFxRate,
    INITIAL_OPERATION_STATE,
  );

  const options = currencies.filter((currency) => currency.code !== "USD");
  const defaultQuote =
    options.find((currency) => currency.code === "MXN")?.code ??
    options[0]?.code;

  return (
    <form
      action={formAction}
      className="space-y-5 rounded-card border border-line bg-surface p-5 sm:p-6"
    >
      {state.error ? (
        <p
          role="alert"
          className="rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
        >
          {operationError(state.error)}
        </p>
      ) : null}

      {state.savedAt ? (
        <p
          role="status"
          className="rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf"
        >
          Tasa guardada. La tienda usará la más reciente con fecha de hoy o
          anterior.
        </p>
      ) : null}

      {options.length === 0 ? (
        <p className="text-[13px] text-muted">
          No hay monedas activas distintas de USD. Activa una moneda antes de
          guardar tasas.
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="Moneda"
              htmlFor="quote"
              hint="La tasa se expresa como 1 USD = X moneda."
            >
              <select
                id="quote"
                name="quote"
                defaultValue={defaultQuote}
                className={inputClass}
              >
                {options.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} · {currency.symbol}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Tasa" htmlFor="rate" hint="Ejemplo: 18,40">
              <input
                id="rate"
                name="rate"
                required
                inputMode="decimal"
                placeholder="18,40"
                className={cn(inputClass, "font-mono")}
              />
            </Field>

            <Field
              label="Vigente desde"
              htmlFor="effectiveOn"
              hint="Puedes programar una tasa para una fecha futura."
            >
              <input
                id="effectiveOn"
                name="effectiveOn"
                type="date"
                required
                defaultValue={today}
                className={inputClass}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <button
              type="submit"
              disabled={pending}
              className={cn(buttonStyles({ size: "md" }))}
            >
              {pending ? "Guardando…" : "Guardar tasa"}
            </button>
            <p className="text-[11.5px] leading-relaxed text-muted">
              Si ya existe una tasa para esa moneda y fecha, se reemplaza.
            </p>
          </div>
        </>
      )}
    </form>
  );
}
