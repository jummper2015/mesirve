"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createPaymentMethod,
  updatePaymentMethod,
} from "@/app/actions/admin-operations";
import {
  CheckboxField,
  Field,
  inputClass,
  textareaClass,
} from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import type { AdminCurrency } from "@/lib/admin-operations";
import {
  INITIAL_OPERATION_STATE,
  operationError,
} from "@/lib/admin-operations-form";
import { PAYMENT_PROVIDERS } from "@/lib/payment-providers";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";

export type PaymentMethodFormValues = {
  id: string;
  code: string;
  countryCode: string;
  currency: string;
  provider: string;
  labelEs: string;
  labelEn: string;
  instructionsEs: string;
  instructionsEn: string;
  detailsEs: string;
  detailsEn: string;
  requiresProof: boolean;
  isActive: boolean;
  sortOrder: string;
};

export function PaymentMethodForm({
  mode,
  values,
  currencies,
}: {
  mode: "create" | "edit";
  values?: PaymentMethodFormValues;
  currencies: AdminCurrency[];
}) {
  const action =
    mode === "create" ? createPaymentMethod : updatePaymentMethod;
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_OPERATION_STATE,
  );

  const [labelEs, setLabelEs] = useState(values?.labelEs ?? "");
  const [code, setCode] = useState(values?.code ?? "");
  const [codeTouched, setCodeTouched] = useState(mode === "edit");

  function handleLabel(value: string) {
    setLabelEs(value);
    if (!codeTouched) setCode(slugify(value));
  }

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
        <Field label="Etiqueta en español" htmlFor="labelEs">
          <input
            id="labelEs"
            name="labelEs"
            required
            maxLength={80}
            value={labelEs}
            onChange={(event) => handleLabel(event.target.value)}
            placeholder="Zelle (USD)"
            className={inputClass}
          />
        </Field>

        <Field
          label="Etiqueta en inglés"
          htmlFor="labelEn"
          hint="Si lo dejas vacío se usa el español."
        >
          <input
            id="labelEn"
            name="labelEn"
            maxLength={80}
            defaultValue={values?.labelEn ?? ""}
            placeholder="Zelle (USD)"
            className={inputClass}
          />
        </Field>

        <Field
          label="Código"
          htmlFor="code"
          hint="Identificador interno único. Se genera desde la etiqueta."
        >
          <input
            id="code"
            name="code"
            maxLength={60}
            value={code}
            onChange={(event) => {
              setCodeTouched(true);
              setCode(event.target.value);
            }}
            placeholder="zelle-usd"
            className={cn(inputClass, "font-mono text-[13px]")}
          />
        </Field>

        <Field
          label="Proveedor"
          htmlFor="provider"
          hint="Se usa para clasificar el pago y mostrar el campo de hash cuando aplica."
        >
          <select
            id="provider"
            name="provider"
            defaultValue={values?.provider ?? "zelle"}
            className={inputClass}
          >
            {PAYMENT_PROVIDERS.map((provider) => (
              <option key={provider.value} value={provider.value}>
                {provider.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Moneda"
          htmlFor="currency"
          hint="La moneda en la que el comprador envía el pago."
        >
          <select
            id="currency"
            name="currency"
            defaultValue={values?.currency ?? "USD"}
            className={inputClass}
          >
            {currencies.map((currency) => (
              <option key={currency.code} value={currency.code}>
                {currency.code} · {currency.symbol}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="País"
          htmlFor="countryCode"
          hint="Opcional. Dos letras, por ejemplo US, MX o CU."
        >
          <input
            id="countryCode"
            name="countryCode"
            maxLength={2}
            defaultValue={values?.countryCode ?? ""}
            placeholder="US"
            className={cn(inputClass, "font-mono uppercase")}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Instrucciones en español"
          htmlFor="instructionsEs"
          hint="Se muestran en el seguimiento del pedido."
        >
          <textarea
            id="instructionsEs"
            name="instructionsEs"
            maxLength={1200}
            defaultValue={values?.instructionsEs ?? ""}
            placeholder="Envía el monto exacto e incluye el código del pedido en el concepto."
            className={textareaClass}
          />
        </Field>

        <Field
          label="Instrucciones en inglés"
          htmlFor="instructionsEn"
          hint="Si lo dejas vacío se usa el español."
        >
          <textarea
            id="instructionsEn"
            name="instructionsEn"
            maxLength={1200}
            defaultValue={values?.instructionsEn ?? ""}
            placeholder="Send the exact amount and include the order code in the memo."
            className={textareaClass}
          />
        </Field>

        <Field
          label="Datos de cobro en español"
          htmlFor="detailsEs"
          hint="Titular, cuenta, alias, correo… Se muestran al comprador."
        >
          <textarea
            id="detailsEs"
            name="detailsEs"
            maxLength={1200}
            defaultValue={values?.detailsEs ?? ""}
            placeholder={"Titular: MESIRVE\nCuenta: 1234 5678\nCorreo: pagos@mesirve.com"}
            className={textareaClass}
          />
        </Field>

        <Field
          label="Datos de cobro en inglés"
          htmlFor="detailsEn"
          hint="Si lo dejas vacío se usa el español."
        >
          <textarea
            id="detailsEn"
            name="detailsEn"
            maxLength={1200}
            defaultValue={values?.detailsEn ?? ""}
            placeholder={"Account holder: MESIRVE\nAccount: 1234 5678\nEmail: pagos@mesirve.com"}
            className={textareaClass}
          />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <CheckboxField
          name="requiresProof"
          label="Requiere comprobante"
          hint="El comprador deberá subir una captura o PDF."
          defaultChecked={values?.requiresProof ?? true}
        />
        <CheckboxField
          name="isActive"
          label="Método activo"
          hint="Si lo desactivas, deja de aparecer en el checkout."
          defaultChecked={values?.isActive ?? true}
        />
      </div>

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

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button
          type="submit"
          disabled={pending}
          className={cn(buttonStyles({ size: "md" }))}
        >
          {pending
            ? "Guardando…"
            : mode === "create"
              ? "Crear método de pago"
              : "Guardar cambios"}
        </button>
        <Link
          href="/admin/operacion/pagos"
          className={cn(buttonStyles({ variant: "ghost", size: "md" }))}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
