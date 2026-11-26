"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createSlot, updateSlot } from "@/app/actions/admin-operations";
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

export type SlotFormValues = {
  id: string;
  date: string;
  start: string;
  end: string;
  capacity: string;
  taken?: number;
  isActive: boolean;
};

export function SlotForm({
  mode,
  values,
  today,
}: {
  mode: "create" | "edit";
  values?: SlotFormValues;
  today: string;
}) {
  const action = mode === "create" ? createSlot : updateSlot;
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
          label="Fecha de entrega"
          htmlFor="date"
          hint="Solo se pueden crear franjas desde hoy en adelante."
        >
          <input
            id="date"
            name="date"
            type="date"
            required
            min={today}
            defaultValue={values?.date ?? today}
            className={inputClass}
          />
        </Field>

        <Field
          label="Capacidad"
          htmlFor="capacity"
          hint={
            mode === "edit" && values?.taken !== undefined
              ? `${values.taken} pedido${values.taken === 1 ? "" : "s"} activo${values.taken === 1 ? "" : "s"} en esta franja.`
              : "Número máximo de pedidos en esta franja."
          }
        >
          <input
            id="capacity"
            name="capacity"
            type="number"
            required
            min={1}
            max={500}
            defaultValue={values?.capacity ?? "8"}
            className={inputClass}
          />
        </Field>

        <Field label="Hora de inicio" htmlFor="start">
          <input
            id="start"
            name="start"
            type="time"
            required
            defaultValue={values?.start.slice(0, 5) ?? "10:00"}
            className={inputClass}
          />
        </Field>

        <Field label="Hora de fin" htmlFor="end">
          <input
            id="end"
            name="end"
            type="time"
            required
            defaultValue={values?.end.slice(0, 5) ?? "13:00"}
            className={inputClass}
          />
        </Field>
      </div>

      <CheckboxField
        name="isActive"
        label="Franja activa"
        hint="Si la desactivas o se llena, deja de aparecer en el checkout."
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
              ? "Crear franja"
              : "Guardar cambios"}
        </button>
        <Link
          href="/admin/operacion/franjas"
          className={cn(buttonStyles({ variant: "ghost", size: "md" }))}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
