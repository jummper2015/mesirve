"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  managerLedger,
  managerPayouts,
  notifications,
  pointsLedger,
  pointsRedemptions,
  profiles,
  welcomeBonusClaims,
} from "@/db/schema";
import { requireCustomer } from "@/lib/auth";
import {
  getManagerBalance,
  getPointsBalance,
  getWelcomeBonusState,
  notify,
  notifyAdmins,
} from "@/lib/loyalty-server";
import { MIN_REDEEM_POINTS } from "@/lib/loyalty";
import { localePath } from "@/lib/site";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function requestRedemption(formData: FormData) {
  const locale = String(formData.get("locale") ?? "es");
  const customer = await requireCustomer("/cuenta/puntos");
  const base = localePath(locale, "/cuenta/puntos");

  // Los gestores no canjean puntos de cliente: cobran comisiones en CUP.
  if (customer.profile.isManager) {
    redirect(base);
  }

  const points = Number(text(formData.get("points")));
  const method = text(formData.get("method")).slice(0, 80);
  const note = text(formData.get("note")).slice(0, 500);

  if (!Number.isInteger(points) || points < MIN_REDEEM_POINTS) {
    redirect(`${base}?error=points`);
  }

  const result = await db.transaction(async (tx) => {
    await tx
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.id, customer.userId))
      .for("update");

    const balance = await getPointsBalance(customer.userId, tx);
    if (points > balance) return false;

    await tx.insert(pointsLedger).values({
      profileId: customer.userId,
      delta: -points,
      reason: "redemption_request",
    });

    await tx.insert(pointsRedemptions).values({
      profileId: customer.userId,
      points,
      method: method || null,
      note: note || null,
      status: "pending",
    });

    await notify(tx, {
      profileId: customer.userId,
      type: "redemption_requested",
      titleEs: "Solicitud de canje recibida",
      titleEn: "Redemption request received",
      bodyEs: `Reservamos ${points} puntos. El equipo te contactará para coordinar la entrega.`,
      bodyEn: `We reserved ${points} points. The team will contact you to arrange delivery.`,
      href: "/cuenta/puntos",
    });

    await notifyAdmins(tx, {
      type: "redemption_pending",
      titleEs: "Nueva solicitud de canje",
      titleEn: "New redemption request",
      bodyEs: `${customer.profile.email} solicita canjear ${points} puntos.`,
      bodyEn: `${customer.profile.email} requested to redeem ${points} points.`,
      href: "/admin/puntos",
    });

    return true;
  });

  if (!result) redirect(`${base}?error=balance`);

  revalidatePath(base);
  redirect(`${base}?ok=requested`);
}

export async function requestWelcomeBonus(formData: FormData) {
  const locale = String(formData.get("locale") ?? "es");
  const customer = await requireCustomer("/cuenta/puntos");
  const base = localePath(locale, "/cuenta/puntos");

  if (customer.profile.isManager) {
    redirect(`${base}?error=manager`);
  }

  const state = await getWelcomeBonusState(customer.userId);
  if (state.hasPriorOrder) {
    redirect(`${base}?error=welcome_order`);
  }
  if (state.status !== "none") {
    redirect(`${base}?error=welcome_exists`);
  }

  const created = await db.transaction(async (tx) => {
    const [claim] = await tx
      .insert(welcomeBonusClaims)
      .values({ profileId: customer.userId, status: "pending" })
      .onConflictDoNothing()
      .returning({ id: welcomeBonusClaims.id });

    if (!claim) return false;

    await notifyAdmins(tx, {
      type: "welcome_bonus_pending",
      titleEs: "Nuevo bono de bienvenida",
      titleEn: "New welcome bonus request",
      bodyEs: `${customer.profile.email} solicita el bono de bienvenida de 5 USD.`,
      bodyEn: `${customer.profile.email} requested the 5 USD welcome bonus.`,
      href: "/admin/puntos",
    });

    return true;
  });

  if (!created) redirect(`${base}?error=welcome_exists`);

  revalidatePath(base);
  redirect(`${base}?ok=welcome_requested`);
}

export async function requestManagerPayout(formData: FormData) {
  const locale = String(formData.get("locale") ?? "es");
  const customer = await requireCustomer("/cuenta/puntos");
  const base = localePath(locale, "/cuenta/puntos");

  if (!customer.profile.isManager) {
    redirect(`${base}?error=manager`);
  }

  const amountCup = Number(text(formData.get("amountCup")));
  const method = text(formData.get("method")).slice(0, 80);
  const note = text(formData.get("note")).slice(0, 500);

  if (!Number.isInteger(amountCup) || amountCup <= 0) {
    redirect(`${base}?error=amount`);
  }

  const result = await db.transaction(async (tx) => {
    await tx
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.id, customer.userId))
      .for("update");

    const balance = await getManagerBalance(customer.userId, tx);
    if (amountCup > balance) return false;

    await tx.insert(managerLedger).values({
      managerId: customer.userId,
      delta: -amountCup,
      reason: "payout_request",
      note: note || null,
    });

    await tx.insert(managerPayouts).values({
      managerId: customer.userId,
      amountCup,
      method: method || null,
      note: note || null,
      status: "pending",
    });

    await notify(tx, {
      profileId: customer.userId,
      type: "manager_payout_requested",
      titleEs: "Solicitud de cobro recibida",
      titleEn: "Payout request received",
      bodyEs: `Reservamos ${amountCup.toLocaleString("es-CU")} CUP. El equipo coordinará el pago contigo.`,
      bodyEn: `We reserved ${amountCup.toLocaleString("en-US")} CUP. The team will coordinate the payment with you.`,
      href: "/cuenta/puntos",
    });

    await notifyAdmins(tx, {
      type: "manager_payout_pending",
      titleEs: "Nuevo cobro de gestor",
      titleEn: "New manager payout",
      bodyEs: `${customer.profile.email} solicita cobrar ${amountCup.toLocaleString("es-CU")} CUP.`,
      bodyEn: `${customer.profile.email} requested a payout of ${amountCup.toLocaleString("en-US")} CUP.`,
      href: "/admin/puntos",
    });

    return true;
  });

  if (!result) redirect(`${base}?error=manager_balance`);

  revalidatePath(base);
  redirect(`${base}?ok=payout_requested`);
}

export async function markNotificationsRead() {
  const customer = await requireCustomer("/cuenta/notificaciones");

  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.profileId, customer.userId),
        isNull(notifications.readAt),
      ),
    );

  revalidatePath("/cuenta/notificaciones");
  revalidatePath("/cuenta");
}
