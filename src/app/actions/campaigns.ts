"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { requireCustomer } from "@/lib/auth";
import { notifyAdmins } from "@/lib/loyalty-server";
import { localePath } from "@/lib/site";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function validLink(value: string) {
  if (!value) return null;
  if (value.startsWith("/")) return value.slice(0, 500);
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString().slice(0, 500);
    }
  } catch {
    // Enlace inválido: se descarta.
  }
  return null;
}

export async function createCampaign(formData: FormData) {
  const locale = String(formData.get("locale") ?? "es");
  const customer = await requireCustomer("/cuenta/campanas");
  const base = localePath(locale, "/cuenta/campanas");

  if (!customer.profile.isManager) redirect(localePath(locale, "/cuenta"));

  const title = text(formData.get("title"));
  const body = text(formData.get("body"));
  const linkUrl = validLink(text(formData.get("linkUrl")));
  const startsOn = text(formData.get("startsOn")) || null;
  const endsOn = text(formData.get("endsOn")) || null;

  if (title.length < 3 || body.length < 10) {
    redirect(`${base}?error=missing`);
  }

  if (startsOn && endsOn && endsOn < startsOn) {
    redirect(`${base}?error=dates`);
  }

  const [created] = await db
    .insert(campaigns)
    .values({
      managerId: customer.userId,
      title: title.slice(0, 140),
      body: body.slice(0, 2000),
      linkUrl,
      startsOn,
      endsOn,
      status: "pending",
    })
    .returning({ title: campaigns.title });

  await notifyAdmins(db, {
    type: "campaign_pending",
    titleEs: "Campaña pendiente de revisión",
    titleEn: "Campaign awaiting review",
    bodyEs: `${created?.title ?? "Nueva campaña"} de ${customer.profile.email}.`,
    bodyEn: `${created?.title ?? "New campaign"} by ${customer.profile.email}.`,
    href: "/admin/campanas",
  });

  revalidatePath(base);
  redirect(`${base}?ok=created`);
}
