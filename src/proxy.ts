import { createServerClient } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { adjustSessionCookie } from "./lib/supabase/session-cookie";

const intl = createMiddleware(routing);

/**
 * `/admin` queda fuera de next-intl (backoffice interno en español) y aquí
 * se refresca la sesión de Supabase para que las cookies se guarden bien.
 */
export default async function proxy(request: NextRequest) {
  const isAdmin = request.nextUrl.pathname.startsWith("/admin");
  const response = isAdmin
    ? NextResponse.next({ request })
    : intl(request);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, adjustSessionCookie(value)),
          );
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(
              name,
              adjustSessionCookie(value),
              options,
            ),
          );
        },
      },
    },
  );

  // Refresca la sesión de Supabase en tienda y admin. El proxy reescribe
  // cookies porque los Server Components no pueden hacerlo.
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
