import { DishArt } from "@/components/ui/dish-art";
import { cn } from "@/lib/utils";

/**
 * Foto del producto con el arte de la casa como respaldo. Usa `<img>` para
 * aceptar cualquier URL (Supabase Storage o externa) sin configurar dominios.
 */
export function DishImage({
  imageUrl,
  alt,
  tint,
  monogram,
  className,
  priority = false,
}: {
  imageUrl?: string | null;
  alt: string;
  tint: string;
  monogram: string;
  className?: string;
  priority?: boolean;
}) {
  if (!imageUrl) {
    return <DishArt tint={tint} monogram={monogram} className={className} />;
  }

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-card bg-gradient-to-br",
        tint,
        className,
      )}
    >
      {/* Las URL del catálogo pueden ser externas: <img> evita configurar dominios. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
    </div>
  );
}
