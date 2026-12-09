"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { notify } from "@/lib/loyalty-server";

const DECISIONS = new Set(["approved", "rejected", "paused"]);

export async function reviewCampaign(formData: FormData) {
  const { profile } = await requireAdmin();
  const campaignId = String(formData.get("campaignId") ?? "");
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("adminNote") ?? "").trim();

  if (!DECISIONS.has(status)) redirect("/admin/campanas?error=state");

  const [campaign] = await db
    .select({
      id: campaigns.id,
      managerId: campaigns.managerId,
      title: campaigns.title,
    })
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);

  if (!campaign) redirect("/admin/campanas?error=not_found");

  await db
    .update(campaigns)
    .set({
      status: status as "approved" | "rejected" | "paused",
      adminNote: adminNote || null,
      reviewedBy: profile.id,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(campaigns.id, campaign.id));

  const labels = {
    approved: {
      es: "Campaña aprobada",
      en: "Campaign approved",
      bodyEs: "Tu campaña ya puede usarse en la tienda.",
      bodyEn: "Your campaign can now be used in the store.",
    },
    rejected: {
      es: "Campaña rechazada",
      en: "Campaign rejected",
      bodyEs: adminNote || "Revisa las normas y vuelve a enviarla.",
      bodyEn: adminNote || "Review the guidelines and submit it again.",
    },
    paused: {
      es: "Campaña pausada",
      en: "Campaign paused",
      bodyEs: adminNote || "El equipo pausó esta campaña.",
      bodyEn: adminNote || "The team paused this campaign.",
    },
  }[status as "approved" | "rejected" | "paused"];

  await notify(db, {
    profileId: campaign.managerId,
    type: `campaign_${status}`,
    titleEs: labels.es,
    titleEn: labels.en,
    bodyEs: `${campaign.title}: ${labels.bodyEs}`,
    bodyEn: `${campaign.title}: ${labels.bodyEn}`,
    href: "/cuenta/campanas",
  });

  revalidatePath("/admin/campanas");
  redirect(`/admin/campanas?ok=${status}`);
}
