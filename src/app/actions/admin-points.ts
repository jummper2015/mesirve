"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  managerLedger,
  managerPayouts,
  pointsLedger,
  pointsRedemptions,
  settings,
  welcomeBonusClaims,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  MAX_BONUS_POINTS_KEY,
  notify,
} from "@/lib/loyalty-server";
import { WELCOME_BONUS_VALID_DAYS } from "@/lib/loyalty";

export async function reviewRedemption(formData: FormData) {
  const { profile } = await requireAdmin();
  const redemptionId = String(formData.get("redemptionId") ?? "");
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("adminNote") ?? "").trim();

  if (status !== "approved" && status !== "rejected") {
    redirect("/admin/puntos?error=state");
  }

  const result = await db.transaction(async (tx) => {
    const [redemption] = await tx
      .select({
        id: pointsRedemptions.id,
        profileId: pointsRedemptions.profileId,
        points: pointsRedemptions.points,
        status: pointsRedemptions.status,
      })
      .from(pointsRedemptions)
      .where(eq(pointsRedemptions.id, redemptionId))
      .limit(1)
      .for("update");

    if (!redemption || redemption.status !== "pending") return null;

    await tx
      .update(pointsRedemptions)
      .set({
        status: status as "approved" | "rejected",
        adminNote: adminNote || null,
        reviewedBy: profile.id,
        reviewedAt: new Date(),
      })
      .where(eq(pointsRedemptions.id, redemption.id));

    if (status === "rejected") {
      await tx.insert(pointsLedger).values({
        profileId: redemption.profileId,
        delta: redemption.points,
        reason: "redemption_refund",
      });
    }

    await notify(tx, {
      profileId: redemption.profileId,
      type: `redemption_${status}`,
      titleEs:
        status === "approved"
          ? "Canje aprobado"
          : "Solicitud de canje rechazada",
      titleEn:
        status === "approved"
          ? "Redemption approved"
          : "Redemption request rejected",
      bodyEs:
        status === "approved"
          ? `El equipo coordinará la entrega de tus ${redemption.points} puntos.`
          : adminNote ||
            `Te devolvimos ${redemption.points} puntos a tu saldo.`,
      bodyEn:
        status === "approved"
          ? `The team will arrange delivery for your ${redemption.points} points.`
          : adminNote ||
            `We returned ${redemption.points} points to your balance.`,
      href: "/cuenta/puntos",
    });

    return redemption;
  });

  revalidatePath("/admin/puntos");
  if (!result) redirect("/admin/puntos?error=state");
  redirect(`/admin/puntos?ok=${status}`);
}

export async function reviewWelcomeBonus(formData: FormData) {
  const { profile } = await requireAdmin();
  const claimId = String(formData.get("claimId") ?? "");
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("adminNote") ?? "").trim();

  if (status !== "approved" && status !== "rejected") {
    redirect("/admin/puntos?error=state");
  }

  const result = await db.transaction(async (tx) => {
    const [claim] = await tx
      .select({
        id: welcomeBonusClaims.id,
        profileId: welcomeBonusClaims.profileId,
        status: welcomeBonusClaims.status,
      })
      .from(welcomeBonusClaims)
      .where(eq(welcomeBonusClaims.id, claimId))
      .limit(1)
      .for("update");

    if (!claim || claim.status !== "pending") return null;

    const approved = status === "approved";
    const expiresAt = approved
      ? new Date(Date.now() + WELCOME_BONUS_VALID_DAYS * 24 * 60 * 60 * 1000)
      : null;

    await tx
      .update(welcomeBonusClaims)
      .set({
        status,
        adminNote: adminNote || null,
        reviewedBy: profile.id,
        reviewedAt: new Date(),
        expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(welcomeBonusClaims.id, claim.id));

    await notify(tx, {
      profileId: claim.profileId,
      type: `welcome_bonus_${status}`,
      titleEs: approved
        ? "Bono de bienvenida aprobado"
        : "Bono de bienvenida rechazado",
      titleEn: approved ? "Welcome bonus approved" : "Welcome bonus rejected",
      bodyEs: approved
        ? `Tienes 5 USD de descuento para tu primera compra desde 50 USD. Vence en ${WELCOME_BONUS_VALID_DAYS} días.`
        : adminNote || "El equipo revisó tu solicitud.",
      bodyEn: approved
        ? `You have a 5 USD discount for your first purchase of 50 USD or more. It expires in ${WELCOME_BONUS_VALID_DAYS} days.`
        : adminNote || "The team reviewed your request.",
      href: "/cuenta/puntos",
    });

    return claim;
  });

  revalidatePath("/admin/puntos");
  if (!result) redirect("/admin/puntos?error=state");
  redirect(`/admin/puntos?ok=welcome_${status}`);
}

export async function reviewManagerPayout(formData: FormData) {
  const { profile } = await requireAdmin();
  const payoutId = String(formData.get("payoutId") ?? "");
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("adminNote") ?? "").trim();

  if (status !== "approved" && status !== "rejected") {
    redirect("/admin/puntos?error=state");
  }

  const result = await db.transaction(async (tx) => {
    const [payout] = await tx
      .select({
        id: managerPayouts.id,
        managerId: managerPayouts.managerId,
        amountCup: managerPayouts.amountCup,
        status: managerPayouts.status,
      })
      .from(managerPayouts)
      .where(eq(managerPayouts.id, payoutId))
      .limit(1)
      .for("update");

    if (!payout || payout.status !== "pending") return null;

    await tx
      .update(managerPayouts)
      .set({
        status,
        adminNote: adminNote || null,
        reviewedBy: profile.id,
        reviewedAt: new Date(),
      })
      .where(eq(managerPayouts.id, payout.id));

    if (status === "rejected") {
      await tx.insert(managerLedger).values({
        managerId: payout.managerId,
        delta: payout.amountCup,
        reason: "payout_refund",
        note: "Reverso por cobro rechazado",
        createdBy: profile.id,
      });
    }

    await notify(tx, {
      profileId: payout.managerId,
      type: `manager_payout_${status}`,
      titleEs:
        status === "approved" ? "Cobro aprobado" : "Cobro rechazado",
      titleEn: status === "approved" ? "Payout approved" : "Payout rejected",
      bodyEs:
        status === "approved"
          ? `El equipo coordinará el pago de ${payout.amountCup.toLocaleString("es-CU")} CUP.`
          : adminNote ||
            `Te devolvimos ${payout.amountCup.toLocaleString("es-CU")} CUP a tu saldo.`,
      bodyEn:
        status === "approved"
          ? `The team will arrange the payment of ${payout.amountCup.toLocaleString("en-US")} CUP.`
          : adminNote ||
            `We returned ${payout.amountCup.toLocaleString("en-US")} CUP to your balance.`,
      href: "/cuenta/puntos",
    });

    return payout;
  });

  revalidatePath("/admin/puntos");
  if (!result) redirect("/admin/puntos?error=state");
  redirect(`/admin/puntos?ok=payout_${status}`);
}

export async function updateLoyaltySettings(formData: FormData) {
  await requireAdmin();
  const raw = String(formData.get("maxBonusPoints") ?? "").trim();
  const maxBonusPoints = Number(raw);

  if (
    !/^\d{1,3}$/.test(raw) ||
    !Number.isInteger(maxBonusPoints) ||
    maxBonusPoints < 0 ||
    maxBonusPoints > 100
  ) {
    redirect("/admin/puntos?error=settings");
  }

  const value = { maxBonusPoints };
  await db
    .insert(settings)
    .values({ key: MAX_BONUS_POINTS_KEY, value })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: new Date() },
    });

  revalidatePath("/admin/puntos");
  redirect("/admin/puntos?ok=settings");
}
