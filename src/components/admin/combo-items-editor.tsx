import {
  addComboItem,
  deleteComboItem,
  updateComboItem,
} from "@/app/actions/admin-combos";
import { Field, inputClass } from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import type {
  AdminComboItem,
  ComboProductOption,
} from "@/lib/admin-combos";
import { cn } from "@/lib/utils";

function price(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function ComboItemsEditor({
  comboId,
  comboPriceCents,
  items,
  products,
  returnTo,
}: {
  comboId: string;
  comboPriceCents: number;
  items: AdminComboItem[];
  products: ComboProductOption[];
  returnTo: string;
}) {
  const regularCents = items.reduce(
    (sum, item) => sum + item.productPriceUsdCents * item.quantity,
    0,
  );
  const savingsCents = regularCents - comboPriceCents;
  const availableProducts = products.filter(
    (product) => product.isActive && product.isAvailable,
  );

  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">
            Contenido del combo
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Productos incluidos en el precio fijo. Sirven para calcular el ahorro
            que ve el cliente. Los extras que agregue el cliente se cobran aparte
            a precio de catálogo.
          </p>
        </div>
        <span className="rounded-full border border-line bg-cream px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
          {items.length} {items.length === 1 ? "producto" : "productos"}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-cream/40 px-4 py-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
            Suma de productos
          </p>
          <p className="mt-1 font-display text-[20px] font-semibold text-ink">
            {price(regularCents)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-cream/40 px-4 py-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
            Precio del combo
          </p>
          <p className="mt-1 font-display text-[20px] font-semibold text-ink">
            {price(comboPriceCents)}
          </p>
        </div>
        <div
          className={cn(
            "rounded-xl border px-4 py-3",
            savingsCents > 0
              ? "border-leaf/20 bg-leaf/5"
              : "border-line bg-cream/40",
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
            Ahorro
          </p>
          <p
            className={cn(
              "mt-1 font-display text-[20px] font-semibold",
              savingsCents > 0 ? "text-leaf" : "text-muted",
            )}
          >
            {savingsCents > 0 ? `−${price(savingsCents)}` : "Sin ahorro"}
          </p>
        </div>
      </div>

      {items.length > 0 ? (
        <div className="mt-5 space-y-3">
          {items.map((item) => (
            <form
              key={item.id}
              action={updateComboItem}
              className="rounded-xl border border-line bg-cream/30 p-4"
            >
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="comboId" value={comboId} />
              <input type="hidden" name="returnTo" value={returnTo} />

              <div className="grid gap-3 sm:grid-cols-[1fr_100px_100px_auto] sm:items-end">
                <div>
                  <p className="text-[13px] font-semibold text-ink">
                    {item.productNameEs}
                    {item.variantNameEs ? ` · ${item.variantNameEs}` : ""}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {price(item.productPriceUsdCents)} c/u · total{" "}
                    {price(item.productPriceUsdCents * item.quantity)}
                  </p>
                </div>

                <Field label="Cantidad" htmlFor={`quantity-${item.id}`}>
                  <input
                    id={`quantity-${item.id}`}
                    name="quantity"
                    inputMode="numeric"
                    defaultValue={item.quantity}
                    className={inputClass}
                  />
                </Field>

                <Field label="Orden" htmlFor={`sort-${item.id}`}>
                  <input
                    id={`sort-${item.id}`}
                    name="sortOrder"
                    inputMode="numeric"
                    defaultValue={item.sortOrder}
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
                    formAction={deleteComboItem}
                    className="inline-flex h-9 items-center rounded-full px-3 text-[12px] font-medium text-brand transition-colors hover:bg-brand-soft"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            </form>
          ))}
        </div>
      ) : null}

      <form
        action={addComboItem}
        className="mt-5 grid gap-3 rounded-xl border border-dashed border-line bg-cream/20 p-4 sm:grid-cols-[1fr_100px_100px_auto] sm:items-end"
      >
        <input type="hidden" name="comboId" value={comboId} />
        <input type="hidden" name="returnTo" value={returnTo} />

        <Field label="Producto" htmlFor="combo-item-product">
          <select
            id="combo-item-product"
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

        <Field label="Cantidad" htmlFor="combo-item-quantity">
          <input
            id="combo-item-quantity"
            name="quantity"
            inputMode="numeric"
            defaultValue="1"
            className={inputClass}
          />
        </Field>

        <Field label="Orden" htmlFor="combo-item-sort">
          <input
            id="combo-item-sort"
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
          Añadir
        </button>
      </form>
    </section>
  );
}
