"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useFavorites } from "@/lib/favorites";
import { cn } from "@/lib/utils";

/**
 * Corazón de favoritos. Se coloca sobre la foto (variante `overlay`) o dentro
 * de la ficha; siempre fuera del enlace para no navegar al guardar.
 */
export function FavoriteButton({
  productId,
  name,
  className,
  variant = "overlay",
}: {
  productId: string;
  /** Nombre visible para lectores de pantalla. */
  name: string;
  className?: string;
  variant?: "overlay" | "plain";
}) {
  const t = useTranslations("favorites");
  const { has, toggle, ready } = useFavorites();
  const active = has(productId);

  return (
    <button
      type="button"
      disabled={!ready}
      aria-pressed={active}
      aria-label={
        active
          ? t("removeAria", { name })
          : t("addAria", { name })
      }
      title={active ? t("removeAria", { name }) : t("addAria", { name })}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggle(productId);
        toast.success(active ? t("removed") : t("added"));
      }}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-full border transition-[color,background-color,transform] duration-150 ease-out active:scale-95 disabled:opacity-50",
        variant === "overlay"
          ? "border-line/70 bg-surface/90 shadow-sm backdrop-blur hover:bg-surface"
          : "border-line bg-surface hover:border-ink/20 hover:bg-cream",
        active ? "text-brand" : "text-ink/70 hover:text-ink",
        className,
      )}
    >
      <Heart
        className="size-[18px]"
        strokeWidth={active ? 2.2 : 1.9}
        fill={active ? "currentColor" : "none"}
      />
    </button>
  );
}
