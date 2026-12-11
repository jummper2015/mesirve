import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseFetch } from "@/lib/supabase/fetch";
import { adjustSessionCookie } from "@/lib/supabase/session-cookie";

/** Cliente de Supabase con la sesión (cookies) del usuario actual. */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { fetch: supabaseFetch },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, adjustSessionCookie(value), options),
            );
          } catch {
            // En Server Components no se pueden escribir cookies;
            // el proxy se encarga de refrescar la sesión.
          }
        },
      },
    },
  );
}
