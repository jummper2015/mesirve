export type CatalogFormState = {
  error: string | null;
  savedAt: number | null;
};

export const INITIAL_CATALOG_STATE: CatalogFormState = {
  error: null,
  savedAt: null,
};

/**
 * Códigos de error de las acciones del catálogo. El backoffice es solo en
 * español, así que los mensajes viven aquí y no en next-intl.
 */
export const CATALOG_ERRORS: Record<string, string> = {
  name: "Escribe un nombre de hasta 80 caracteres.",
  slug: "El enlace debe usar minúsculas, números y guiones.",
  slug_taken: "Ya existe otro registro con ese enlace.",
  price: "El precio no es válido. Usa hasta dos decimales, por ejemplo 3,80.",
  compare:
    "El precio anterior debe ser mayor que el precio actual (o dejarse vacío).",
  number: "Revisa los números: deben ser enteros dentro del rango.",
  url: "La imagen debe ser una URL http(s) o una ruta del sitio.",
  category: "La categoría elegida no existe.",
  not_found: "Ese registro ya no existe.",
  unknown: "No se pudo guardar. Inténtalo de nuevo.",
};

export function catalogError(code: string) {
  return CATALOG_ERRORS[code] ?? CATALOG_ERRORS.unknown;
}

export const PRODUCT_STATUS = [
  { value: "todos", label: "Todos" },
  { value: "disponibles", label: "Disponibles" },
  { value: "agotados", label: "Agotados" },
  { value: "ocultos", label: "Ocultos" },
] as const;

export type ProductStatusFilter = (typeof PRODUCT_STATUS)[number]["value"];
