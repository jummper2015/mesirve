import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Reseñas reales: media de 1 a 5 con estrellas llenas y el total al lado.
 * Si no hay reseñas no se pinta nada, para no inventar valoraciones.
 */
export function RatingStars({
  rating,
  count,
  className,
  size = "sm",
}: {
  rating: number | null | undefined;
  count?: number;
  className?: string;
  size?: "sm" | "md";
}) {
  if (!rating) return null;

  const rounded = Math.round(rating);
  const starClass = size === "md" ? "size-4" : "size-3.5";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink",
        className,
      )}
      aria-label={
        count === undefined
          ? `${rating.toFixed(1)} / 5`
          : `${rating.toFixed(1)} / 5 · ${count}`
      }
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => (
          <Star
            key={index}
            className={cn(
              starClass,
              index < rounded
                ? "fill-brand text-brand"
                : "fill-transparent text-line",
            )}
            strokeWidth={1.6}
          />
        ))}
      </span>
      <span className="tabular-nums">{rating.toFixed(1)}</span>
      {count === undefined ? null : (
        <span className="text-muted">({count})</span>
      )}
    </span>
  );
}
