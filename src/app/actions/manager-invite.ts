"use server";

import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { managerInvites, profiles } from "@/db/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ensureReferralCode, notifyAdmins } from "@/lib/loyalty-server";
import { getSiteUrl, localePath } from "@/lib/site";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function withQuery(path: string, values: Record<string, string>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function authError(code: string | undefined) {
  if (code === "user_already_exists" || code === "email_exists") {
    return "email_taken";
  }
  if (code === "weak_password") return "weak_password";
  if (code === "over_email_send_rate_limit") return "rate_limit";
  return "signup";
}

export async function acceptManagerInvite(formData: FormData) {
  const locale = String(formData.get("locale") ?? "es");
  const token = text(formData.get("token"));
  const fullName = text(formData.get("fullName"));
  const email = text(formData.get("email")).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const base = localePath(locale, "/gestores/aceptar");

  if (!token || !fullName || !email || password.length < 8) {
    redirect(withQuery(base, { token, error: "missing" }));
  }

  const [invite] = await db
    .select({
      id: managerInvites.id,
      email: managerInvites.email,
      expiresAt: managerInvites.expiresAt,
      usedAt: managerInvites.usedAt,
    })
    .from(managerInvites)
    .where(eq(managerInvites.token, token))
    .limit(1);

  if (!invite) {
    redirect(withQuery(base, { token, error: "invalid" }));
  }

  if (invite.usedAt) {
    redirect(withQuery(base, { token, error: "used" }));
  }

  if (invite.expiresAt.getTime() <= Date.now()) {
    redirect(withQuery(base, { token, error: "expired" }));
  }

  if (invite.email && invite.email.toLowerCase() !== email) {
    redirect(withQuery(base, { token, error: "email" }));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, locale },
      emailRedirectTo: `${getSiteUrl()}${localePath(locale, "/cuenta/verificar")}`,
    },
  });

  if (error) {
    redirect(withQuery(base, { token, error: authError(error.code) }));
  }

  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    redirect(withQuery(base, { token, error: "email_taken" }));
  }

  if (!data.user) {
    redirect(withQuery(base, { token, error: "signup" }));
  }

  const [claimed] = await db
    .update(managerInvites)
    .set({ usedAt: new Date(), usedBy: data.user.id })
    .where(and(eq(managerInvites.id, invite.id), isNull(managerInvites.usedAt)))
    .returning({ id: managerInvites.id });

  if (!claimed) {
    redirect(withQuery(base, { token, error: "used" }));
  }

  await db
    .update(profiles)
    .set({ isManager: true, fullName, updatedAt: new Date() })
    .where(eq(profiles.id, data.user.id));

  try {
    await ensureReferralCode(data.user.id);
    await notifyAdmins(db, {
      type: "manager_joined",
      titleEs: "Nuevo gestor en el equipo",
      titleEn: "New manager on the team",
      bodyEs: `${fullName} (${email}) aceptó la invitación.`,
      bodyEn: `${fullName} (${email}) accepted the invitation.`,
      href: "/admin/gestores",
    });
  } catch (loyaltyError) {
    console.error("[acceptManagerInvite:loyalty]", loyaltyError);
  }

  if (data.session) {
    redirect(localePath(locale, "/cuenta/puntos"));
  }

  redirect(
    withQuery(localePath(locale, "/cuenta/verificar"), {
      email,
      next: "/cuenta/puntos",
      sent: "1",
    }),
  );
}
