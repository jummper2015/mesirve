import {
  Beef,
  Cake,
  Candy,
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Fish,
  Gift,
  Package,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  beef: Beef,
  cake: Cake,
  candy: Candy,
  coffee: Coffee,
  cookie: Cookie,
  croissant: Croissant,
  cupsoda: CupSoda,
  fish: Fish,
  gift: Gift,
  package: Package,
  utensils: Utensils,
};

/** Icono de categoría administrado desde `categories.icon`. */
export function CategoryIcon({
  icon,
  className,
}: {
  icon?: string | null;
  className?: string;
}) {
  const Icon = ICONS[icon?.trim().toLowerCase() ?? ""] ?? Utensils;

  return (
    <Icon
      aria-hidden="true"
      strokeWidth={1.8}
      className={cn("size-5", className)}
    />
  );
}
