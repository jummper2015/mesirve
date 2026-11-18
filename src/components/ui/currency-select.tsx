"use client";

import { ChevronDown } from "lucide-react";
import { CURRENCIES, useCurrency, type CurrencyCode } from "@/lib/currency";
import { cn } from "@/lib/utils";

export function CurrencySelect({ className }: { className?: string }) {
  const { currency, setCurrency } = useCurrency();

  return (
    <div className={cn("relative inline-flex items-center", className)}>
      <select
        aria-label="Moneda"
        value={currency}
        onChange={(event) => setCurrency(event.target.value as CurrencyCode)}
        className="h-9 appearance-none rounded-full border border-line bg-surface pl-3 pr-8 text-[13px] font-semibold tracking-wide text-ink transition-colors hover:border-ink/25"
      >
        {CURRENCIES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.code}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 size-3.5 text-muted"
        strokeWidth={2}
      />
    </div>
  );
}
