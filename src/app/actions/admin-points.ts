"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { pointsLedger, pointsRedemptions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { notify } from "@/lib/loyalty-server";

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
