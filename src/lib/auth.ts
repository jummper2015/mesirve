import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminUser();
  if (!session) redirect("/admin/login");
  return session;
}
