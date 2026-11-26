"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  currencies,
  deliverySlots,
  fxRates,
  paymentMethods,
  zones,
} from "@/db/schema";
import { havanaToday } from "@/lib/admin-operations";
import type { OperationFormState } from "@/lib/admin-operations-form";
import { requireAdmin } from "@/lib/auth";
import {
  isPaymentProvider,
  type PaymentProviderValue,
} from "@/lib/payment-providers";
import { slugify } from "@/lib/slug";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Result<T> = { ok: true; values: T } | { ok: false; error: string };

function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function checked(formData: FormData, name: string) {
  const value = formData.get(name);
  return value === "on" || value === "true" || value === "1";
}

function optionalInt(
  raw: string,
  min: number,
  max: number,
): number | null | undefined {
  if (!raw) return null;
  if (!/^\d{1,5}$/.test(raw)) return undefined;
  const value = Number(raw);
  if (value < min || value > max) return undefined;
  return value;
}

/** Acepta «3,80», «3.80» o «0». Devuelve centavos. */
function parseMoneyCents(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  if (!Number.isFinite(cents) || cents < 0 || cents > 1_000_000) return null;
  return cents;
}

/** Acepta «18,4», «18.40» o «0.92». */
function parseRate(raw: string): string | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,8})?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0 || value > 1_000_000) return null;
  return normalized;
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function normalizeTime(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return `${match[1]}:${match[2]}`;
}

function timeValue(value: string) {
  return `${value}:00`;
}

function errorCode(error: unknown) {
  let current: unknown = error;

  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === "object" && current !== null && "code" in current) {
      const code = (current as { code?: unknown }).code;
      // Solo SQLSTATE (5 dígitos); evita confundirlo con ECONNRESET, etc.
      if (typeof code === "string" && /^\d{5}$/.test(code)) return code;
    }
    current = (current as { cause?: unknown }).cause;
  }

  return "";
}

function writeError(error: unknown, duplicateCode = "duplicate") {
  const code = errorCode(error);
  if (code === "23505") return duplicateCode;
  if (code === "23503") return "in_use";
  console.error("[admin-operations] no se pudo guardar:", error);
  return "unknown";
}

function fail(error: string): OperationFormState {
  return { error, savedAt: null };
}

function saved(): OperationFormState {
  return { error: null, savedAt: Date.now() };
}

function revalidateOperations() {
  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath("/combos");
  revalidatePath("/finalizar");
  revalidatePath("/admin/operacion");
  revalidatePath("/admin/operacion/tarifas");
  revalidatePath("/admin/operacion/zonas");
  revalidatePath("/admin/operacion/franjas");
  revalidatePath("/admin/operacion/pagos");
}

function safeReturn(formData: FormData, fallback: string) {
  const value = String(formData.get("returnTo") ?? "");
  return value.startsWith("/admin/") ? value : fallback;
}

async function isActiveCurrency(code: string) {
  const [row] = await db
    .select({ code: currencies.code })
    .from(currencies)
    .where(and(eq(currencies.code, code), eq(currencies.isActive, true)))
    .limit(1);
  return Boolean(row);
}

/* -------------------------------------------------------------------------- */
/* Tarifas de cambio                                                          */
/* -------------------------------------------------------------------------- */

export async function saveFxRate(
  _previous: OperationFormState,
  formData: FormData,
): Promise<OperationFormState> {
  const { profile } = await requireAdmin();

  const quote = field(formData, "quote").toUpperCase();
  if (!(await isActiveCurrency(quote))) return fail("currency");

  const effectiveOn = field(formData, "effectiveOn");
  if (!isIsoDate(effectiveOn)) return fail("date");

  const rate = parseRate(field(formData, "rate"));
  if (!rate) return fail("rate");

  try {
    await db
      .insert(fxRates)
      .values({
        base: "USD",
        quote,
        rate,
        effectiveOn,
        source: "manual",
        createdBy: profile.id,
      })
      .onConflictDoUpdate({
        target: [fxRates.base, fxRates.quote, fxRates.effectiveOn],
        set: { rate, source: "manual", createdBy: profile.id },
      });
  } catch (error) {
    return fail(writeError(error));
  }

  revalidateOperations();
  return saved();
}

/* -------------------------------------------------------------------------- */
/* Zonas                                                                      */
/* -------------------------------------------------------------------------- */

type ZoneValues = {
  name: string;
  feeUsdCents: number;
  sortOrder: number;
  isActive: boolean;
};

function readZone(formData: FormData): Result<ZoneValues> {
  const name = field(formData, "name");
  if (!name || name.length > 80) return { ok: false, error: "name" };

  const feeUsdCents = parseMoneyCents(field(formData, "fee"));
  if (feeUsdCents === null) return { ok: false, error: "fee" };

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 9999);
  if (sortOrder === undefined) return { ok: false, error: "number" };

  return {
    ok: true,
    values: {
      name,
      feeUsdCents,
      sortOrder: sortOrder ?? 0,
      isActive: checked(formData, "isActive"),
    },
  };
}

async function zoneNameTaken(name: string, excludeId?: string) {
  const rows = await db.select({ id: zones.id, name: zones.name }).from(zones);
  const normalized = name.trim().toLowerCase();
  return rows.some(
    (row) =>
      row.id !== excludeId && row.name.trim().toLowerCase() === normalized,
  );
}

export async function createZone(
  _previous: OperationFormState,
  formData: FormData,
): Promise<OperationFormState> {
  await requireAdmin();

  const parsed = readZone(formData);
  if (!parsed.ok) return fail(parsed.error);
  if (await zoneNameTaken(parsed.values.name)) return fail("zone_name_taken");

  let id: string;
  try {
    const [row] = await db
      .insert(zones)
      .values(parsed.values)
      .returning({ id: zones.id });
    id = row.id;
  } catch (error) {
    return fail(writeError(error));
  }

  revalidateOperations();
  redirect(`/admin/operacion/zonas/${id}?ok=created`);
}

export async function updateZone(
  _previous: OperationFormState,
  formData: FormData,
): Promise<OperationFormState> {
  await requireAdmin();

  const id = field(formData, "id");
  if (!UUID.test(id)) return fail("not_found");

  const parsed = readZone(formData);
  if (!parsed.ok) return fail(parsed.error);
  if (await zoneNameTaken(parsed.values.name, id)) {
    return fail("zone_name_taken");
  }

  try {
    const updated = await db
      .update(zones)
      .set(parsed.values)
      .where(eq(zones.id, id))
      .returning({ id: zones.id });
    if (updated.length === 0) return fail("not_found");
  } catch (error) {
    return fail(writeError(error));
  }

  revalidateOperations();
  return saved();
}

export async function toggleZoneActive(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isActive: zones.isActive })
      .from(zones)
      .where(eq(zones.id, id))
      .limit(1);

    if (row) {
      await db
        .update(zones)
        .set({ isActive: !row.isActive })
        .where(eq(zones.id, id));
      revalidateOperations();
    }
  }

  redirect(safeReturn(formData, "/admin/operacion/zonas"));
}

/* -------------------------------------------------------------------------- */
/* Franjas de entrega                                                         */
/* -------------------------------------------------------------------------- */

type SlotValues = {
  deliveryDate: string;
  startTime: string;
  endTime: string;
  capacity: number;
  isActive: boolean;
};

function readSlot(formData: FormData): Result<SlotValues> {
  const deliveryDate = field(formData, "date");
  if (!isIsoDate(deliveryDate) || deliveryDate < havanaToday()) {
    return { ok: false, error: "date" };
  }

  const start = normalizeTime(field(formData, "start"));
  const end = normalizeTime(field(formData, "end"));
  if (!start || !end) return { ok: false, error: "time" };
  if (end <= start) return { ok: false, error: "range" };

  const capacity = optionalInt(field(formData, "capacity"), 1, 500);
  if (capacity === undefined || capacity === null) {
    return { ok: false, error: "capacity" };
  }

  return {
    ok: true,
    values: {
      deliveryDate,
      startTime: timeValue(start),
      endTime: timeValue(end),
      capacity,
      isActive: checked(formData, "isActive"),
    },
  };
}

async function slotTaken(
  deliveryDate: string,
  startTime: string,
  excludeId?: string,
) {
  const [row] = await db
    .select({ id: deliverySlots.id })
    .from(deliverySlots)
    .where(
      and(
        eq(deliverySlots.deliveryDate, deliveryDate),
        eq(deliverySlots.startTime, startTime),
      ),
    )
    .limit(1);

  return Boolean(row && row.id !== excludeId);
}

export async function createSlot(
  _previous: OperationFormState,
  formData: FormData,
): Promise<OperationFormState> {
  await requireAdmin();

  const parsed = readSlot(formData);
  if (!parsed.ok) return fail(parsed.error);
  if (
    await slotTaken(parsed.values.deliveryDate, parsed.values.startTime)
  ) {
    return fail("slot_taken");
  }

  let id: string;
  try {
    const [row] = await db
      .insert(deliverySlots)
      .values(parsed.values)
      .returning({ id: deliverySlots.id });
    id = row.id;
  } catch (error) {
    return fail(writeError(error, "slot_taken"));
  }

  revalidateOperations();
  redirect(`/admin/operacion/franjas/${id}?ok=created`);
}

export async function updateSlot(
  _previous: OperationFormState,
  formData: FormData,
): Promise<OperationFormState> {
  await requireAdmin();

  const id = field(formData, "id");
  if (!UUID.test(id)) return fail("not_found");

  const parsed = readSlot(formData);
  if (!parsed.ok) return fail(parsed.error);
  if (
    await slotTaken(
      parsed.values.deliveryDate,
      parsed.values.startTime,
      id,
    )
  ) {
    return fail("slot_taken");
  }

  try {
    const updated = await db
      .update(deliverySlots)
      .set(parsed.values)
      .where(eq(deliverySlots.id, id))
      .returning({ id: deliverySlots.id });
    if (updated.length === 0) return fail("not_found");
  } catch (error) {
    return fail(writeError(error, "slot_taken"));
  }

  revalidateOperations();
  return saved();
}

export async function toggleSlotActive(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isActive: deliverySlots.isActive })
      .from(deliverySlots)
      .where(eq(deliverySlots.id, id))
      .limit(1);

    if (row) {
      await db
        .update(deliverySlots)
        .set({ isActive: !row.isActive })
        .where(eq(deliverySlots.id, id));
      revalidateOperations();
    }
  }

  redirect(safeReturn(formData, "/admin/operacion/franjas"));
}

/* -------------------------------------------------------------------------- */
/* Métodos de pago                                                            */
/* -------------------------------------------------------------------------- */

type PaymentMethodValues = {
  code: string;
  countryCode: string | null;
  currency: string;
  provider: PaymentProviderValue;
  labelEs: string;
  labelEn: string;
  instructionsEs: string | null;
  instructionsEn: string | null;
  accountData: { detailsEs: string | null; detailsEn: string | null } | null;
  requiresProof: boolean;
  isActive: boolean;
  sortOrder: number;
};

async function readPaymentMethod(
  formData: FormData,
): Promise<Result<PaymentMethodValues>> {
  const labelEs = field(formData, "labelEs");
  const labelEn = field(formData, "labelEn") || labelEs;
  if (!labelEs || labelEs.length > 80 || labelEn.length > 80) {
    return { ok: false, error: "labels" };
  }

  const code = slugify(field(formData, "code") || labelEs);
  if (!code || code.length > 60) return { ok: false, error: "code" };

  const countryRaw = field(formData, "countryCode").toUpperCase();
  if (countryRaw && !/^[A-Z]{2}$/.test(countryRaw)) {
    return { ok: false, error: "country" };
  }

  const currency = field(formData, "currency").toUpperCase();
  if (!(await isActiveCurrency(currency))) {
    return { ok: false, error: "currency" };
  }

  const provider = field(formData, "provider");
  if (!isPaymentProvider(provider)) {
    return { ok: false, error: "provider" };
  }

  const instructionsEs = field(formData, "instructionsEs");
  const instructionsEn = field(formData, "instructionsEn");
  const detailsEs = field(formData, "detailsEs");
  const detailsEn = field(formData, "detailsEn");
  if (
    instructionsEs.length > 1200 ||
    instructionsEn.length > 1200 ||
    detailsEs.length > 1200 ||
    detailsEn.length > 1200
  ) {
    return { ok: false, error: "details" };
  }

  const sortOrder = optionalInt(field(formData, "sortOrder"), 0, 9999);
  if (sortOrder === undefined) return { ok: false, error: "number" };

  return {
    ok: true,
    values: {
      code,
      countryCode: countryRaw || null,
      currency,
      provider,
      labelEs,
      labelEn,
      instructionsEs: instructionsEs || null,
      instructionsEn: instructionsEn || instructionsEs || null,
      accountData:
        detailsEs || detailsEn
          ? { detailsEs: detailsEs || null, detailsEn: detailsEn || null }
          : null,
      requiresProof: checked(formData, "requiresProof"),
      isActive: checked(formData, "isActive"),
      sortOrder: sortOrder ?? 0,
    },
  };
}

async function paymentCodeTaken(code: string, excludeId?: string) {
  const [row] = await db
    .select({ id: paymentMethods.id })
    .from(paymentMethods)
    .where(eq(paymentMethods.code, code))
    .limit(1);
  return Boolean(row && row.id !== excludeId);
}

export async function createPaymentMethod(
  _previous: OperationFormState,
  formData: FormData,
): Promise<OperationFormState> {
  await requireAdmin();

  const parsed = await readPaymentMethod(formData);
  if (!parsed.ok) return fail(parsed.error);
  if (await paymentCodeTaken(parsed.values.code)) return fail("code_taken");

  let id: string;
  try {
    const [row] = await db
      .insert(paymentMethods)
      .values(parsed.values)
      .returning({ id: paymentMethods.id });
    id = row.id;
  } catch (error) {
    return fail(writeError(error, "code_taken"));
  }

  revalidateOperations();
  redirect(`/admin/operacion/pagos/${id}?ok=created`);
}

export async function updatePaymentMethod(
  _previous: OperationFormState,
  formData: FormData,
): Promise<OperationFormState> {
  await requireAdmin();

  const id = field(formData, "id");
  if (!UUID.test(id)) return fail("not_found");

  const parsed = await readPaymentMethod(formData);
  if (!parsed.ok) return fail(parsed.error);
  if (await paymentCodeTaken(parsed.values.code, id)) {
    return fail("code_taken");
  }

  try {
    const updated = await db
      .update(paymentMethods)
      .set(parsed.values)
      .where(eq(paymentMethods.id, id))
      .returning({ id: paymentMethods.id });
    if (updated.length === 0) return fail("not_found");
  } catch (error) {
    return fail(writeError(error, "code_taken"));
  }

  revalidateOperations();
  return saved();
}

export async function togglePaymentMethodActive(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id");
  if (UUID.test(id)) {
    const [row] = await db
      .select({ isActive: paymentMethods.isActive })
      .from(paymentMethods)
      .where(eq(paymentMethods.id, id))
      .limit(1);

    if (row) {
      await db
        .update(paymentMethods)
        .set({ isActive: !row.isActive })
        .where(eq(paymentMethods.id, id));
      revalidateOperations();
    }
  }

  redirect(safeReturn(formData, "/admin/operacion/pagos"));
}
