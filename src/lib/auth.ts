import { eq } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { localePath } from "@/lib/site";

export type CustomerSession = {
  userId: string;
  email: string;
  profile: {
    id: string;
    email: string;
    fullName: string | null;
    phone: string | null;
    countryCode: string | null;
    preferredCurrency: string;
    preferredLocale: string;
    isAdmin: boolean;
    isManager: boolean;
  };
};

export type AdminSession = {
  userId: string;
  email: string;
  profile: {
    id: string;
    email: string;
    fullName: string | null;
  };
};

/** Devuelve la sesión solo si el usuario autenticado es admin. */
export async function getAdminUser(): Promise<AdminSession | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) return null;

  const [profile] = await db
    .select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      isAdmin: profiles.isAdmin,
    })
    .from(profiles)
    .where(eq(profiles.id, user.id))
    .limit(1);

  if (!profile?.isAdmin) return null;

  return {
    userId: user.id,
    email: profile.email,
    profile: {
      id: profile.id,
      email: profile.email,
      fullName: profile.fullName,
    },
  };
}

/** Cualquier usuario autenticado con perfil, sea admin o cliente. */
export async function getCustomerUser(): Promise<CustomerSession | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) return null;

  const [profile] = await db
    .select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      phone: profiles.phone,
      countryCode: profiles.countryCode,
      preferredCurrency: profiles.preferredCurrency,
      preferredLocale: profiles.preferredLocale,
      isAdmin: profiles.isAdmin,
      isManager: profiles.isManager,
    })
    .from(profiles)
    .where(eq(profiles.id, user.id))
    .limit(1);

  if (!profile) return null;

  return {
    userId: user.id,
    email: profile.email,
    profile,
  };
}

/** Exige sesión de cliente y vuelve al destino después de entrar. */
export async function requireCustomer(
  nextPath = "/finalizar",
): Promise<CustomerSession> {
  const session = await getCustomerUser();
  if (session) return session;

  const locale = await getLocale();
  redirect(
    localePath(locale, `/cuenta?next=${encodeURIComponent(nextPath)}`),
  );
}

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminUser();
  if (!session) redirect("/admin/login");
  return session;
}
