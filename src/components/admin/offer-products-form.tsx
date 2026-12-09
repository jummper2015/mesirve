"use client";

import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { saveOfferProducts } from "@/app/actions/admin-offers";
import { buttonStyles } from "@/components/ui/button";
import type { OfferProductOption } from "@/lib/admin-offers";
import { cn } from "@/lib/utils";

function price(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function OfferProductsForm({
  offerId,
  products,
  selectedIds,
  returnTo,
}: {
  offerId: string;
  products: OfferProductOption[];
  selectedIds: string[];
  returnTo: string;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(selectedIds),
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return products;

    return products.filter(
      (product) =>
        product.nameEs.toLowerCase().includes(needle) ||
        product.nameEn.toLowerCase().includes(needle) ||
        (product.categoryName ?? "").toLowerCase().includes(needle),
    );
  }, [products, query]);

  function toggle(productId: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  }

  function selectVisible() {
    setSelected((previous) => {
      const next = new Set(previous);
      for (const product of filtered) next.add(product.id);
      return next;
    });
  }

  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">
            Productos en oferta
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Solo los productos visibles y disponibles se muestran en la tienda.
            El precio de oferta se calcula sobre el precio de catálogo.
          </p>
        </div>
        <span className="rounded-full border border-line bg-cream px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
          {selected.size} elegidos
        </span>
      </div>

      <label className="mt-4 flex h-10 items-center gap-2 rounded-xl border border-line bg-cream/40 px-3">
        <Search className="size-4 shrink-0 text-muted" strokeWidth={1.8} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar producto o categoría…"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/60"
        />
      </label>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[11.5px] text-muted">
          {filtered.length} de {products.length} productos
        </p>
        <button
          type="button"
          onClick={selectVisible}
          className="text-[11.5px] font-semibold text-brand"
        >
          Seleccionar los visibles
        </button>
      </div>

      <div className="mt-3 max-h-[520px] overflow-y-auto overscroll-contain rounded-xl border border-line">
        <ul className="divide-y divide-line">
          {filtered.map((product) => {
            const active = selected.has(product.id);
            const visible = product.isActive && product.isAvailable;

            return (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => toggle(product.id)}
                  aria-pressed={active}
                  className={cn(
                    "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors",
                    active ? "bg-brand-soft/50" : "hover:bg-cream/50",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-md border",
                      active
                        ? "border-brand bg-brand text-white"
                        : "border-line bg-surface",
                    )}
                  >
                    {active ? <Check className="size-3.5" strokeWidth={3} /> : null}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">
                      {product.nameEs}
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                      {product.categoryName ?? "Sin categoría"} ·{" "}
                      {price(product.priceUsdCents)}
                    </span>
                  </span>

                  {!visible ? (
                    <span className="shrink-0 rounded-full bg-muted/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                      No visible
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>

        {filtered.length === 0 ? (
          <p className="px-4 py-8 text-center text-[12.5px] text-muted">
            No encontramos productos.
          </p>
        ) : null}
      </div>

      <form action={saveOfferProducts} className="mt-4">
        <input type="hidden" name="offerId" value={offerId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        {[...selected].map((productId) => (
          <input
            key={productId}
            type="hidden"
            name="productIds"
            value={productId}
          />
        ))}

        <button type="submit" className={cn(buttonStyles({ size: "sm" }))}>
          Guardar productos
        </button>
      </form>
    </section>
  );
}
