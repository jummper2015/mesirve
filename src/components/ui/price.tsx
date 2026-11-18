"use client";

import { useCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

export function Price({
  usdCents,
  className,
}: {
  usdCents: number;
  className?: string;
}) {
  const { format } = useCurrency();
  return <span className={cn("tabular-nums", className)}>{format(usdCents)}</span>;
}
