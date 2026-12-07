import {
  addComboSlot,
  addComboSlotOption,
  deleteComboSlot,
  deleteComboSlotOption,
  updateComboSlot,
} from "@/app/actions/admin-combos";
import { Field, inputClass } from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import type { AdminComboSlot, ComboProductOption } from "@/lib/admin-combos";
import { cn } from "@/lib/utils";

function price(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function ComboSlotsEditor({
  comboId,
  slots,
  products,
  returnTo,
}: {
  comboId: string;
  slots: AdminComboSlot[];
  products: ComboProductOption[];
  returnTo: string;
}) {
  const availableProducts = products.filter(
    (product) => product.isActive && product.isAvailable,
  );

  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">
            Espacios del combo armable
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Cada espacio permite elegir una o varias opciones. El precio final
            parte del precio del combo y suma los ajustes de las opciones.
          </p>
        </div>
        <span className="rounded-full border border-line bg-cream px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
          {slots.length} {slots.length === 1 ? "espacio" : "espacios"}
        </span>
      </div>

      <div className="mt-5 space-y-4">
        {slots.map((slot) => (
          <div
            key={slot.id}
            className="rounded-xl border border-line bg-cream/30 p-4"
          >
            <form action={updateComboSlot}>
              <input type="hidden" name="id" value={slot.id} />
              <input type="hidden" name="comboId" value={comboId} />
              <input type="hidden" name="returnTo" value={returnTo} />

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_90px_90px_80px_auto] lg:items-end">
                <Field label="Nombre ES" htmlFor={`slot-label-es-${slot.id}`}>
                  <input
                    id={`slot-label-es-${slot.id}`}
                    name="labelEs"
                    required
                    maxLength={80}
                    defaultValue={slot.labelEs}
                    className={inputClass}
                  />
                </Field>
                <Field label="Nombre EN" htmlFor={`slot-label-en-${slot.id}`}>
                  <input
                    id={`slot-label-en-${slot.id}`}
                    name="labelEn"
                    maxLength={80}
                    defaultValue={slot.labelEn}
                    className={inputClass}
                  />
                </Field>
                <Field label="Mín." htmlFor={`slot-min-${slot.id}`}>
                  <input
                    id={`slot-min-${slot.id}`}
                    name="minSelect"
                    inputMode="numeric"
                    defaultValue={slot.minSelect}
                    className={inputClass}
                  />
                </Field>
                <Field label="Máx." htmlFor={`slot-max-${slot.id}`}>
                  <input
                    id={`slot-max-${slot.id}`}
                    name="maxSelect"
                    inputMode="numeric"
                    defaultValue={slot.maxSelect}
                    className={inputClass}
                  />
                </Field>
                <Field label="Orden" htmlFor={`slot-sort-${slot.id}`}>
                  <input
                    id={`slot-sort-${slot.id}`}
                    name="sortOrder"
                    inputMode="numeric"
                    defaultValue={slot.sortOrder}
                    className={inputClass}
                  />
                </Field>
                <div className="flex items-center gap-1 pb-0.5">
                  <button
                    type="submit"
                    className={cn(buttonStyles({ variant: "outline", size: "sm" }))}
                  >
                    Guardar
                  </button>
                  <button
                    type="submit"
                    formAction={deleteComboSlot}
                    className="inline-flex h-9 items-center rounded-full px-3 text-[12px] font-medium text-brand transition-colors hover:bg-brand-soft"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            </form>

            <div className="mt-4 border-t border-line pt-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                Opciones
              </p>

              {slot.options.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {slot.options.map((option) => (
                    <li
                      key={option.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-[12.5px] text-ink">
                        {option.productNameEs}
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-[12px] text-muted">
                        {option.priceDeltaCents > 0 ? "+" : null}
                        {price(option.priceDeltaCents)}
                        <form action={deleteComboSlotOption}>
                          <input type="hidden" name="id" value={option.id} />
                          <input type="hidden" name="comboId" value={comboId} />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button
                            type="submit"
                            className="text-[11.5px] font-medium text-brand hover:underline"
                          >
                            Quitar
                          </button>
                        </form>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[12px] text-muted">
                  Este espacio todavía no tiene opciones.
                </p>
              )}

              <form
                action={addComboSlotOption}
                className="mt-3 grid gap-2 sm:grid-cols-[1fr_120px_auto] sm:items-end"
              >
                <input type="hidden" name="slotId" value={slot.id} />
                <input type="hidden" name="comboId" value={comboId} />
                <input type="hidden" name="returnTo" value={returnTo} />

                <Field label="Producto" htmlFor={`option-product-${slot.id}`}>
                  <select
                    id={`option-product-${slot.id}`}
                    name="productId"
                    required
                    className={inputClass}
                  >
                    <option value="">Elige un producto</option>
                    {availableProducts.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.nameEs} · {price(product.priceUsdCents)}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Ajuste USD" htmlFor={`option-delta-${slot.id}`}>
                  <input
                    id={`option-delta-${slot.id}`}
                    name="priceDelta"
                    inputMode="decimal"
                    defaultValue="0.00"
                    className={inputClass}
                  />
                </Field>

                <button
                  type="submit"
                  className={cn(buttonStyles({ variant: "outline", size: "sm" }), "mb-0.5")}
                >
                  Añadir opción
                </button>
              </form>
            </div>
          </div>
        ))}
      </div>

      <form
        action={addComboSlot}
        className="mt-5 grid gap-3 rounded-xl border border-dashed border-line bg-cream/20 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_90px_90px_80px_auto] lg:items-end"
      >
        <input type="hidden" name="comboId" value={comboId} />
        <input type="hidden" name="returnTo" value={returnTo} />

        <Field label="Nombre ES" htmlFor="new-slot-label-es">
          <input
            id="new-slot-label-es"
            name="labelEs"
            required
            maxLength={80}
            placeholder="Proteína"
            className={inputClass}
          />
        </Field>
        <Field label="Nombre EN" htmlFor="new-slot-label-en">
          <input
            id="new-slot-label-en"
            name="labelEn"
            maxLength={80}
            placeholder="Protein"
            className={inputClass}
          />
        </Field>
        <Field label="Mín." htmlFor="new-slot-min">
          <input
            id="new-slot-min"
            name="minSelect"
            inputMode="numeric"
            defaultValue="1"
            className={inputClass}
          />
        </Field>
        <Field label="Máx." htmlFor="new-slot-max">
          <input
            id="new-slot-max"
            name="maxSelect"
            inputMode="numeric"
            defaultValue="1"
            className={inputClass}
          />
        </Field>
        <Field label="Orden" htmlFor="new-slot-sort">
          <input
            id="new-slot-sort"
            name="sortOrder"
            inputMode="numeric"
            defaultValue="0"
            className={inputClass}
          />
        </Field>
        <button
          type="submit"
          className={cn(buttonStyles({ size: "sm" }), "mb-0.5")}
        >
          Añadir espacio
        </button>
      </form>
    </section>
  );
}
