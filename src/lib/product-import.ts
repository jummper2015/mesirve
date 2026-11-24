import { slugify } from "@/lib/slug";

/**
 * Importación masiva de productos por CSV. El mismo parser corre en el
 * navegador (vista previa) y en el servidor (validación definitiva): nunca se
 * confía en la vista previa del cliente.
 */

export const IMPORT_MAX_ROWS = 500;
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;

export type ImportField =
  | "slug"
  | "nameEs"
  | "nameEn"
  | "category"
  | "price"
  | "compareAt"
  | "descriptionEs"
  | "descriptionEn"
  | "imageUrl"
  | "isAvailable"
  | "isActive"
  | "sortOrder"
  | "maxPerOrder"
  | "prepMinutes";

export type ImportIssue = { line: number; message: string };

export type ParsedImportRow = {
  line: number;
  slug: string;
  nameEs: string;
  nameEn: string;
  category: string;
  priceCents: number;
  compareAtCents: number | null;
  descriptionEs: string | null;
  descriptionEn: string | null;
  imageUrl: string | null;
  isAvailable: boolean;
  isActive: boolean;
  sortOrder: number;
  maxPerOrder: number | null;
  prepMinutes: number | null;
};

export type ParsedImport = {
  /** Solo filas válidas; las inválidas se explican en `issues`. */
  rows: ParsedImportRow[];
  issues: ImportIssue[];
  headerError: string | null;
  /** Columnas que trae el archivo; al actualizar solo se tocan estas. */
  present: ImportField[];
};

export type ImportState = {
  status: "idle" | "ok" | "error";
  created: number;
  updated: number;
  message: string | null;
  issues: ImportIssue[];
};

export const INITIAL_IMPORT_STATE: ImportState = {
  status: "idle",
  created: 0,
  updated: 0,
  message: null,
  issues: [],
};

const HEADER_ALIASES: Record<string, ImportField> = {
  slug: "slug",
  enlace: "slug",
  nombre_es: "nameEs",
  nombre: "nameEs",
  name_es: "nameEs",
  name: "nameEs",
  producto: "nameEs",
  nombre_en: "nameEn",
  name_en: "nameEn",
  categoria: "category",
  category: "category",
  precio_usd: "price",
  precio: "price",
  price_usd: "price",
  price: "price",
  precio_anterior_usd: "compareAt",
  precio_anterior: "compareAt",
  compare_at_price_usd: "compareAt",
  compare_at: "compareAt",
  descripcion_es: "descriptionEs",
  descripcion: "descriptionEs",
  description_es: "descriptionEs",
  description: "descriptionEs",
  descripcion_en: "descriptionEn",
  description_en: "descriptionEn",
  imagen_url: "imageUrl",
  imagen: "imageUrl",
  image_url: "imageUrl",
  image: "imageUrl",
  foto: "imageUrl",
  disponible: "isAvailable",
  available: "isAvailable",
  is_available: "isAvailable",
  activo: "isActive",
  active: "isActive",
  is_active: "isActive",
  orden: "sortOrder",
  sort_order: "sortOrder",
  order: "sortOrder",
  max_por_pedido: "maxPerOrder",
  max_per_order: "maxPerOrder",
  maximo_por_pedido: "maxPerOrder",
  prep_minutos: "prepMinutes",
  prep_minutes: "prepMinutes",
  minutos_preparacion: "prepMinutes",
};

const FIELD_LABELS: Partial<Record<ImportField, string>> = {
  nameEs: "nombre_es",
  price: "precio_usd",
};

const TEMPLATE_HEADERS = [
  "slug",
  "nombre_es",
  "nombre_en",
  "categoria",
  "precio_usd",
  "precio_anterior_usd",
  "descripcion_es",
  "descripcion_en",
  "imagen_url",
  "disponible",
  "activo",
  "orden",
  "max_por_pedido",
  "prep_minutos",
] as const;

const TEMPLATE_ROWS = [
  [
    "ejemplo-pollo-asado",
    "Pollo asado de ejemplo",
    "Example roast chicken",
    "platos",
    "12.50",
    "",
    "Pollo adobado 12 horas, horneado lento.",
    "Marinated for 12 hours, slow roasted.",
    "",
    "sí",
    "sí",
    "10",
    "",
    "",
  ],
  [
    "ejemplo-refresco",
    "Refresco de ejemplo",
    "Example soda",
    "bebidas",
    "2.50",
    "3.00",
    "Botella de 1.5 L.",
    "1.5 L bottle.",
    "",
    "sí",
    "sí",
    "20",
    "6",
    "5",
  ],
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizeHeader(value: string) {
  return normalize(value)
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

function detectDelimiter(header: string): "," | ";" | "\t" {
  let inQuotes = false;
  const counts = { ",": 0, ";": 0, "\t": 0 };

  for (const char of header) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && char in counts) {
      counts[char as keyof typeof counts] += 1;
    }
  }

  const ranked = (
    Object.entries(counts) as [keyof typeof counts, number][]
  ).sort((a, b) => b[1] - a[1]);

  return ranked[0][1] > 0 ? ranked[0][0] : ",";
}

type CsvRecord = { cells: string[]; line: number };

function parseRecords(text: string, delimiter: string) {
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let cell = "";
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (char === "\n") line += 1;
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      continue;
    }

    if (char === delimiter) {
      cells.push(cell);
      cell = "";
      continue;
    }

    if (char === "\n") {
      cells.push(cell);
      if (cells.some((value) => value.trim() !== "")) {
        records.push({ cells, line: recordLine });
      }
      cells = [];
      cell = "";
      line += 1;
      recordLine = line;
      continue;
    }

    cell += char;
  }

  cells.push(cell);
  if (cells.some((value) => value.trim() !== "")) {
    records.push({ cells, line: recordLine });
  }

  return { records, unterminated: inQuotes };
}

/** Acepta «3,80», «3.80», «$3.80» o «3». Devuelve centavos. */
function parsePriceCents(raw: string): number | null {
  const normalized = raw
    .replace(/\s/g, "")
    .replace(/[^\d.,-]/g, "")
    .replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(normalized)) return null;

  const cents = Math.round(Number(normalized) * 100);
  if (!Number.isFinite(cents) || cents < 1 || cents > 1_000_000) return null;
  return cents;
}

function parseInteger(
  raw: string,
  min: number,
  max: number,
): number | null | undefined {
  if (!raw) return null;
  if (!/^\d{1,5}$/.test(raw)) return undefined;

  const value = Number(raw);
  return value >= min && value <= max ? value : undefined;
}

function parseBoolean(raw: string): boolean | null {
  const value = normalize(raw);
  if (!value) return true;
  if (["si", "s", "true", "1", "x", "yes", "y"].includes(value)) return true;
  if (["no", "n", "false", "0"].includes(value)) return false;
  return null;
}

function isHttpUrl(value: string) {
  if (value.startsWith("/")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Lee y valida el CSV. Devuelve solo filas válidas y una lista de problemas con
 * su número de línea para que el admin pueda corregir el archivo.
 */
export function parseProductCsv(text: string): ParsedImport {
  const empty: ParsedImport = {
    rows: [],
    issues: [],
    headerError: null,
    present: [],
  };

  const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!source.trim()) {
    return { ...empty, headerError: "El archivo está vacío." };
  }

  const delimiter = detectDelimiter(source.split("\n", 1)[0] ?? "");
  const { records, unterminated } = parseRecords(source, delimiter);

  if (unterminated) {
    return {
      ...empty,
      headerError: "El CSV tiene comillas sin cerrar. Revisa el archivo.",
    };
  }

  const [header, ...dataRecords] = records;
  if (!header) {
    return { ...empty, headerError: "El archivo está vacío." };
  }

  if (dataRecords.length > IMPORT_MAX_ROWS) {
    return {
      ...empty,
      headerError: `Máximo ${IMPORT_MAX_ROWS} productos por importación.`,
    };
  }

  const fieldIndex: Partial<Record<ImportField, number>> = {};
  header.cells.forEach((value, index) => {
    const field = HEADER_ALIASES[normalizeHeader(value)];
    if (field && fieldIndex[field] === undefined) fieldIndex[field] = index;
  });

  const missing = (["nameEs", "price"] as const).filter(
    (field) => fieldIndex[field] === undefined,
  );
  if (missing.length > 0) {
    return {
      ...empty,
      headerError: `Faltan columnas obligatorias: ${missing
        .map((field) => FIELD_LABELS[field])
        .join(", ")}.`,
    };
  }

  const present = Object.keys(fieldIndex) as ImportField[];
  const rows: ParsedImportRow[] = [];
  const issues: ImportIssue[] = [];
  const seenSlugs = new Map<string, number>();

  for (const record of dataRecords) {
    const cell = (field: ImportField) => {
      const index = fieldIndex[field];
      return index === undefined ? "" : (record.cells[index] ?? "").trim();
    };

    const errors: string[] = [];

    const nameEs = cell("nameEs");
    if (!nameEs) {
      errors.push("Escribe el nombre en español.");
    } else if (nameEs.length > 80) {
      errors.push("El nombre supera los 80 caracteres.");
    }

    const nameEn = cell("nameEn") || nameEs;
    if (nameEn.length > 80) {
      errors.push("El nombre en inglés supera los 80 caracteres.");
    }

    const rawSlug = cell("slug");
    const slug = slugify(rawSlug) || slugify(nameEs);
    if (!slug) {
      errors.push("No se pudo generar el enlace; escribe uno.");
    } else {
      const duplicateLine = seenSlugs.get(slug);
      if (duplicateLine) {
        errors.push(
          `El enlace «${slug}» se repite con la fila ${duplicateLine}.`,
        );
      } else {
        seenSlugs.set(slug, record.line);
      }
    }

    const rawPrice = cell("price");
    const priceCents = parsePriceCents(rawPrice);
    if (priceCents === null) {
      errors.push(
        rawPrice
          ? `El precio «${rawPrice}» no es válido.`
          : "Escribe el precio en USD.",
      );
    }

    const rawCompareAt = cell("compareAt");
    const compareAtCents = rawCompareAt
      ? parsePriceCents(rawCompareAt)
      : null;
    if (rawCompareAt && compareAtCents === null) {
      errors.push(`El precio anterior «${rawCompareAt}» no es válido.`);
    } else if (
      compareAtCents !== null &&
      priceCents !== null &&
      compareAtCents <= priceCents
    ) {
      errors.push("El precio anterior debe ser mayor que el precio actual.");
    }

    const descriptionEs = cell("descriptionEs") || null;
    const descriptionEn = cell("descriptionEn") || null;
    if (descriptionEs && descriptionEs.length > 600) {
      errors.push("La descripción en español supera los 600 caracteres.");
    }
    if (descriptionEn && descriptionEn.length > 600) {
      errors.push("La descripción en inglés supera los 600 caracteres.");
    }

    const imageUrl = cell("imageUrl") || null;
    if (imageUrl && (imageUrl.length > 500 || !isHttpUrl(imageUrl))) {
      errors.push("La imagen debe ser una URL http(s) o una ruta del sitio.");
    }

    const isAvailable = parseBoolean(cell("isAvailable"));
    if (isAvailable === null) {
      errors.push("«disponible» debe ser sí o no.");
    }

    const isActive = parseBoolean(cell("isActive"));
    if (isActive === null) {
      errors.push("«activo» debe ser sí o no.");
    }

    const sortOrder = parseInteger(cell("sortOrder"), 0, 9999);
    if (sortOrder === undefined) {
      errors.push("«orden» debe ser un entero entre 0 y 9999.");
    }

    const maxPerOrder = parseInteger(cell("maxPerOrder"), 1, 99);
    if (maxPerOrder === undefined) {
      errors.push("«max_por_pedido» debe ser un entero entre 1 y 99.");
    }

    const prepMinutes = parseInteger(cell("prepMinutes"), 0, 600);
    if (prepMinutes === undefined) {
      errors.push("«prep_minutos» debe ser un entero entre 0 y 600.");
    }

    if (errors.length > 0) {
      issues.push({ line: record.line, message: errors.join(" ") });
      continue;
    }

    rows.push({
      line: record.line,
      slug,
      nameEs,
      nameEn,
      category: cell("category"),
      priceCents: priceCents as number,
      compareAtCents,
      descriptionEs,
      descriptionEn,
      imageUrl,
      isAvailable: isAvailable as boolean,
      isActive: isActive as boolean,
      sortOrder: sortOrder ?? 0,
      maxPerOrder: maxPerOrder ?? null,
      prepMinutes: prepMinutes ?? null,
    });
  }

  return { rows, issues, headerError: null, present };
}

/** Plantilla CSV lista para Excel (BOM, punto y coma y campos entre comillas). */
export function buildTemplateCsv() {
  const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;

  return [
    "\uFEFF" + TEMPLATE_HEADERS.join(";"),
    ...TEMPLATE_ROWS.map((row) => row.map(quote).join(";")),
    "",
  ].join("\r\n");
}
