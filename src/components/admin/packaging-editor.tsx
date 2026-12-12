import {
  createPackaging,
  deletePackaging,
  updatePackaging,
} from "@/app/actions/admin-catalog";
import {
  CheckboxField,
  Field,
  inputClass,
} from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import type { AdminPackaging } from "@/lib/admin-catalog";
import { cn } from "@/lib/utils";

function priceValue(cents: number) {
  return (cents / 100).toFixed(2);
}

function TypeField({
  value,
  id,
}: {
  value?: "box" | "basket" | "sack" | "tube";
  id: string;
}) {
  return (
    <Field label="Tipo" htmlFor={id}>
      <select
        id={id}
        name="kind"
        defaultValue={value ?? "box"}
        className={inputClass}
      >
        <option value="box">Caja</option>
        <option value="basket">Cesto</option>
        <option value="sack">Saco</option>
        <option value="tube">Tubo</option>
      </select>
    </Field>
  );
}

/**
 * Presentaciones adicionales de un producto. La unidad siempre usa el precio
 * base del producto; aquí se añaden cajas, cestos, sacos y tubos con precio
 * especial propio.
 */
export function PackagingEditor({
  productId,
  packaging,
  returnTo,
}: {
  productId: string;
  packaging: AdminPackaging[];
  returnTo: string;
}) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">
            Presentaciones
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Añade presentaciones por caja, cesto, saco o tubo con su precio
            especial. La unidad sigue usando el precio base del producto. El
            cliente elige la presentación en la ficha.
          </p>
        </div>
        <span className="rounded-full border border-line bg-cream px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
          {packaging.length}{" "}
          {packaging.length === 1 ? "presentación" : "presentaciones"}
        </span>
      </div>

      {packaging.length > 0 ? (
        <div className="mt-5 space-y-3">
          {packaging.map((option) => {
            const formId = `packaging-${option.id}`;
            return (
              <form
                key={option.id}
                id={formId}
                action={updatePackaging}
                className="rounded-xl border border-line bg-cream/30 p-4"
              >
                <input type="hidden" name="id" value={option.id} />
                <input type="hidden" name="productId" value={productId} />
                <input type="hidden" name="returnTo" value={returnTo} />

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[110px_1fr_1fr_90px_120px_80px]">
                  <TypeField
                    value={option.kind === "unit" ? "box" : option.kind}
                    id={`kind-${option.id}`}
                  />

                  <Field label="Nombre ES" htmlFor={`nameEs-${option.id}`}>
                    <input
                      id={`nameEs-${option.id}`}
                      name="nameEs"
                      required
                      maxLength={80}
                      defaultValue={option.nameEs}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Nombre EN" htmlFor={`nameEn-${option.id}`}>
                    <input
                      id={`nameEn-${option.id}`}
                      name="nameEn"
                      maxLength={80}
                      defaultValue={option.nameEn}
                      className={inputClass}
                    />
                  </Field>

                  <Field
                    label="Unidades"
                    htmlFor={`unitsPerPack-${option.id}`}
                  >
                    <input
                      id={`unitsPerPack-${option.id}`}
                      name="unitsPerPack"
                      inputMode="numeric"
                      defaultValue={option.unitsPerPack}
                      className={inputClass}
                    />
                  </Field>

                  <Field
                    label="Precio USD"
                    htmlFor={`price-${option.id}`}
                    hint="Precio total del empaque."
                  >
                    <input
                      id={`price-${option.id}`}
                      name="price"
                      inputMode="decimal"
                      defaultValue={priceValue(option.priceUsdCents)}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Orden" htmlFor={`sortOrder-${option.id}`}>
                    <input
                      id={`sortOrder-${option.id}`}
                      name="sortOrder"
                      inputMode="numeric"
                      defaultValue={option.sortOrder}
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                  <CheckboxField
                    name="isActive"
                    label="Activa"
                    hint="Si la desactivas, deja de mostrarse en la ficha."
                    defaultChecked={option.isActive}
                  />
                  <div className="ml-auto flex items-center gap-2">
                    <button
                      type="submit"
                      className={cn(buttonStyles({ size: "sm" }))}
                    >
                      Guardar
                    </button>
                    <button
                      type="submit"
                      formAction={deletePackaging}
                      className="inline-flex h-8 items-center rounded-full px-3 text-[12px] font-medium text-brand transition-colors hover:bg-brand-soft"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              </form>
            );
          })}
        </div>
      ) : (
        <p className="mt-5 rounded-xl border border-dashed border-line bg-cream/40 px-4 py-6 text-center text-[12.5px] text-muted">
          Este producto todavía no tiene presentaciones. La unidad está
          disponible con su precio base.
        </p>
      )}

      <form
        action={createPackaging}
        className="mt-5 rounded-xl border border-dashed border-brand/30 bg-brand-soft/20 p-4"
      >
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="returnTo" value={returnTo} />

        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand">
          Añadir presentación
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[110px_1fr_1fr_90px_120px_80px]">
          <TypeField id="new-kind" />

          <Field label="Nombre ES" htmlFor="new-nameEs">
            <input
              id="new-nameEs"
              name="nameEs"
              required
              maxLength={80}
              placeholder="Caja x6"
              className={inputClass}
            />
          </Field>

          <Field label="Nombre EN" htmlFor="new-nameEn">
            <input
              id="new-nameEn"
              name="nameEn"
              maxLength={80}
              placeholder="Box of 6"
              className={inputClass}
            />
          </Field>

          <Field label="Unidades" htmlFor="new-unitsPerPack">
            <input
              id="new-unitsPerPack"
              name="unitsPerPack"
              inputMode="numeric"
              defaultValue="6"
              className={inputClass}
            />
          </Field>

          <Field
            label="Precio USD"
            htmlFor="new-price"
            hint="Precio total del empaque."
          >
            <input
              id="new-price"
              name="price"
              inputMode="decimal"
              placeholder="12.00"
              className={inputClass}
            />
          </Field>

          <Field label="Orden" htmlFor="new-sortOrder">
            <input
              id="new-sortOrder"
              name="sortOrder"
              inputMode="numeric"
              defaultValue="0"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
          <CheckboxField
            name="isActive"
            label="Activa"
            defaultChecked
          />
          <button
            type="submit"
            className={cn(buttonStyles({ size: "sm" }), "ml-auto")}
          >
            Añadir presentación
          </button>
        </div>
      </form>
    </section>
  );
}
