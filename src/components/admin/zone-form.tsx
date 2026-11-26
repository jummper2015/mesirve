"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createZone, updateZone } from "@/app/actions/admin-operations";
import {
  CheckboxField,
  Field,
  inputClass,
} from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import {
  INITIAL_OPERATION_STATE,
  operationError,
} from "@/lib/admin-operations-form";
import { cn } from "@/lib/utils";

export type ZoneFormValues = {
  id: string;
  name: string;
  fee: string;
  sortOrder: string;
  isActive: boolean;
};

export function ZoneForm({
  mode,
  values,
}: {
  mode: "create" | "edit";
  values?: ZoneFormValues;
}) {
  const action = mode === "create" ? createZone : updateZone;
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_OPERATION_STATE,
  );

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
          {operationError(state.error)}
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

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Nombre de la zona"
          htmlFor="name"
          hint="Ejemplo: Manzanillo centro, Campechuela, Niquero."
        >
          <input
            id="name"
            name="name"
            required
            maxLength={80}
            defaultValue={values?.name ?? ""}
            placeholder="Manzanillo centro"
            className={inputClass}
          />
        </Field>

        <Field
          label="Tarifa de entrega (USD)"
          htmlFor="fee"
          hint="Usa 0 si la entrega es gratuita en esta zona."
        >
          <input
            id="fee"
            name="fee"
            required
            inputMode="decimal"
            defaultValue={values?.fee ?? "0.00"}
            placeholder="2,50"
            className={inputClass}
          />
        </Field>

        <Field
          label="Orden"
          htmlFor="sortOrder"
          hint="Menor número aparece primero en el checkout."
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

      <CheckboxField
        name="isActive"
        label="Zona activa"
        hint="Si la desactivas, deja de aparecer en el checkout. Los pedidos anteriores la conservan."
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
              ? "Crear zona"
              : "Guardar cambios"}
        </button>
        <Link
          href="/admin/operacion/zonas"
          className={cn(buttonStyles({ variant: "ghost", size: "md" }))}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
