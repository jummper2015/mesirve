export type OperationFormState = {
  error: string | null;
  savedAt: number | null;
};

export const INITIAL_OPERATION_STATE: OperationFormState = {
  error: null,
  savedAt: null,
};

/**
 * El backoffice es solo en español, así que los mensajes de las acciones de
 * operación viven aquí y no en next-intl.
 */
export const OPERATION_ERRORS: Record<string, string> = {
  name: "Escribe un nombre de hasta 80 caracteres.",
  zone_name_taken: "Ya existe una zona con ese nombre.",
  fee: "La tarifa no es válida. Usa hasta dos decimales, por ejemplo 2,50.",
  number: "Revisa los números: deben ser enteros dentro del rango.",
  date: "La fecha no es válida o ya pasó.",
  time: "Las horas deben tener el formato HH:MM.",
  range: "La hora de fin debe ser posterior a la hora de inicio.",
  capacity: "La capacidad debe ser un número entero entre 1 y 500.",
  slot_taken: "Ya existe una franja para ese día con la misma hora de inicio.",
  currency: "La moneda no está activa.",
  rate: "La tasa no es válida. Usa un número mayor que cero.",
  code: "El código debe usar minúsculas, números y guiones.",
  code_taken: "Ya existe un método de pago con ese código.",
  provider: "Elige un proveedor válido.",
  labels: "Escribe las etiquetas en español e inglés (máximo 80 caracteres).",
  country: "El país debe tener dos letras, por ejemplo US o MX.",
  details: "Los datos de cobro no pueden superar 1200 caracteres.",
  not_found: "Ese registro ya no existe.",
  in_use: "No se puede guardar porque hay pedidos que usan este registro.",
  duplicate: "Ya existe un registro con esos datos.",
  unknown: "No se pudo guardar. Inténtalo de nuevo.",
};

export function operationError(code: string) {
  return OPERATION_ERRORS[code] ?? OPERATION_ERRORS.unknown;
}
