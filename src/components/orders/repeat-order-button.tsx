"use client";

import { RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { buttonStyles } from "@/components/ui/button";
import { useCart, type CartLine } from "@/lib/cart";
import { cn } from "@/lib/utils";

/**
 * Vuelve a llenar el carrito con las líneas de un pedido anterior. El checkout
 * recalcula precios y disponibilidad; aquí solo se recupera la intención.
 */
export function RepeatOrderButton({
  lines,
  className,
}: {
  lines: CartLine[];
  className?: string;
}) {
  const t = useTranslations("order");
  const { add } = useCart();

  if (lines.length === 0) return null;

  function repeat() {
    lines.forEach((line) => add(line, line.qty));
    toast.success(t("repeatAdded"));
  }

  return (
    <button
      type="button"
      onClick={repeat}
      className={cn(
        buttonStyles({ variant: "outline", size: "md" }),
        "w-full",
        className,
      )}
    >
      <RotateCcw className="size-4" strokeWidth={1.9} />
      {t("repeatOrder")}
    </button>
  );
}
