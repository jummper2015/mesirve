"use client";

import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function CartLink({ label }: { label: string }) {
  const { count, ready } = useCart();

  return (
    <Link
      href="/carrito"
      aria-label={label}
      className="relative inline-flex size-9 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-ink/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
    >
      <ShoppingBag className="size-4" strokeWidth={1.8} />
      {ready && count > 0 ? (
        <span
          className={cn(
            "absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-4 text-white tabular-nums",
          )}
          aria-hidden
        >
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
    </Link>
  );
}
