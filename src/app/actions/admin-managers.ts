"use server";

import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { managerInvites, profiles } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { ensureReferralCode, notify } from "@/lib/loyalty-server";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function createManagerInvite(formData: FormData) {
  const { profile } = await requireAdmin();
  const email = text(formData.get("email")).toLowerCase() || null;
  const days = Number(text(formData.get("days")) || "7");

  if (!Number.isInteger(days) || days < 1 || days > 30) {
    redirect("/admin/gestores?error=days");
  }

  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const token = randomBytes(24).toString("base64url");

  await db.insert(managerInvites).values({
    token,
    email,
    createdBy: profile.id,
    expiresAt,
  });

  revalidatePath("/admin/gestores");
  redirect("/admin/gestores?ok=invited");
}

export async function revokeManagerInvite(formData: FormData) {
  await requireAdmin();
  const id = text(formData.get("id"));
  if (!id) redirect("/admin/gestores?error=not_found");

  await db
    .delete(managerInvites)
    .where(and(eq(managerInvites.id, id), isNull(managerInvites.usedAt)));

  revalidatePath("/admin/gestores");
  redirect("/admin/gestores?ok=revoked");
}

export async function promoteManager(formData: FormData) {
  await requireAdmin();
  const email = text(formData.get("email")).toLowerCase();
  if (!email) redirect("/admin/gestores?error=missing");

  const [profile] = await db
    .select({ id: profiles.id, email: profiles.email })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);

  if (!profile) redirect("/admin/gestores?error=not_found");

  await db
    .update(profiles)
    .set({ isManager: true, updatedAt: new Date() })
    .where(eq(profiles.id, profile.id));

  try {
    await ensureReferralCode(profile.id);
    await notify(db, {
      profileId: profile.id,
      type: "manager_promoted",
      titleEs: "Ya eres gestor de MESIRVE",
      titleEn: "You are now a MESIRVE manager",
      bodyEs: "Comparte tu enlace, gana puntos y crea campañas desde tu cuenta.",
      bodyEn: "Share your link, earn points and create campaigns from your account.",
      href: "/cuenta/puntos",
    });
  } catch (error) {
    console.error("[promoteManager]", error);
  }

  revalidatePath("/admin/gestores");
  redirect("/admin/gestores?ok=promoted");
}

export async function demoteManager(formData: FormData) {
  await requireAdmin();
  const id = text(formData.get("id"));
  if (!id) redirect("/admin/gestores?error=not_found");

  await db
    .update(profiles)
    .set({ isManager: false, updatedAt: new Date() })
    .where(eq(profiles.id, id));

  revalidatePath("/admin/gestores");
  redirect("/admin/gestores?ok=demoted");
}
