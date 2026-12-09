"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  notifications,
  pointsLedger,
  pointsRedemptions,
  profiles,
} from "@/db/schema";
import { requireCustomer } from "@/lib/auth";
import { getPointsBalance, notify, notifyAdmins } from "@/lib/loyalty-server";
import { MIN_REDEEM_POINTS } from "@/lib/loyalty";
import { localePath } from "@/lib/site";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function requestRedemption(formData: FormData) {
  const locale = String(formData.get("locale") ?? "es");
  const customer = await requireCustomer("/cuenta/puntos");
  const base = localePath(locale, "/cuenta/puntos");

  if (!customer.profile.isManager) {
    redirect(localePath(locale, "/cuenta"));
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
