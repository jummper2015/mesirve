"use client";

import { Minus, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Price } from "@/components/ui/price";
import type { Locale } from "@/i18n/routing";
import type { ComboCatalogProduct } from "@/lib/queries";
import { cn } from "@/lib/utils";

export type ComboSelection = Record<string, number>;

export function ComboProductPicker({
  products,
  selected,
  onChange,
  locale,
  title,
  hint,
  maxTotal,
}: {
  products: ComboCatalogProduct[];
  selected: ComboSelection;
  onChange: (next: ComboSelection) => void;
  locale: Locale;
  title: string;
  hint: string;
  maxTotal?: number;
}) {
  const [query, setQuery] = useState("");
  const total = useMemo(
    () => Object.values(selected).reduce((sum, qty) => sum + qty, 0),
    [selected],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return products;
    return products.filter(
      (product) =>
        product.name[locale].toLowerCase().includes(needle) ||
        (product.categoryName ?? "").toLowerCase().includes(needle),
    );
  }, [locale, products, query]);

  function setQty(productId: string, qty: number) {
    const next = { ...selected };
    const current = next[productId] ?? 0;
    const target = Math.max(0, Math.min(20, Math.round(qty)));

    if (maxTotal !== undefined && target > current) {
      const others = total - current;
      if (others + target > maxTotal) return;
    }

    if (target === 0) {
      delete next[productId];
    } else {
      next[productId] = target;
    }
    onChange(next);
  }

  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="border-b border-line p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">{hint}</p>
          </div>
          <span className="shrink-0 rounded-full bg-cream px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
            {total}
            {maxTotal !== undefined ? ` / ${maxTotal}` : ""}
          </span>
        </div>

        <label className="mt-3 flex h-10 items-center gap-2 rounded-xl border border-line bg-cream/40 px-3">
          <Search className="size-4 shrink-0 text-muted" strokeWidth={1.8} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={locale === "es" ? "Buscar producto…" : "Search product…"}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/60"
          />
        </label>
      </div>

      <div className="max-h-[360px] overflow-y-auto overscroll-contain">
        {filtered.length === 0 ? (
          <p className="px-4 py-8 text-center text-[12.5px] text-muted">
            {locale === "es" ? "No encontramos productos." : "No products found."}
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {filtered.map((product) => {
              const qty = selected[product.id] ?? 0;
              return (
                <li
                  key={product.id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {product.name[locale]}
                    </p>
                    <p className="mt-0.5 flex items-center gap-2 text-[11.5px] text-muted">
                      {product.categoryName ? (
                        <span className="truncate">{product.categoryName}</span>
                      ) : null}
                      <Price usdCents={product.priceUsdCents} />
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setQty(product.id, qty - 1)}
                      disabled={qty === 0}
                      aria-label={
                        locale === "es" ? "Quitar uno" : "Remove one"
                      }
                      className="flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-ink/20 hover:text-ink disabled:opacity-30"
                    >
                      <Minus className="size-3.5" strokeWidth={2.2} />
                    </button>
                    <span className="w-6 text-center text-[13px] tabular-nums text-ink">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty(product.id, qty + 1)}
                      disabled={maxTotal !== undefined && total >= maxTotal}
                      aria-label={locale === "es" ? "Añadir uno" : "Add one"}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-ink/20 hover:text-ink",
                        maxTotal !== undefined &&
                          total >= maxTotal &&
                          "opacity-30",
                      )}
                    >
                      <Plus className="size-3.5" strokeWidth={2.2} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
