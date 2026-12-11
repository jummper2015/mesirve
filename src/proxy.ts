import { createServerClient } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { supabaseFetch } from "./lib/supabase/fetch";
import { adjustSessionCookie } from "./lib/supabase/session-cookie";

const intl = createMiddleware(routing);

/** Rutas en las que de verdad hace falta refrescar/validar la sesión. */
const AUTH_PREFIXES = [
  "/admin",
  "/cuenta",
  "/finalizar",
  "/pedidos",
  "/favoritos",
];

function withoutLocale(pathname: string) {
  return pathname.replace(/^\/(es|en)(?=\/|$)/, "") || "/";
}

function needsAuth(pathname: string) {
  const path = withoutLocale(pathname);
  return AUTH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

function hasAuthCookie(request: NextRequest) {
  return request.cookies
    .getAll()
    .some(
      (cookie) =>
        cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"),
    );
}

/**
 * `/admin` queda fuera de next-intl (backoffice interno en español) y aquí
 * se refresca la sesión de Supabase para que las cookies se guarden bien.
 */
export default async function proxy(request: NextRequest) {
  const isAdmin = request.nextUrl.pathname.startsWith("/admin");
  const response = isAdmin
    ? NextResponse.next({ request })
    : intl(request);

  // La tienda pública no necesita validar la sesión en cada visita. Evitamos
  // una llamada a Supabase Auth (y su posible cuelgue) en home, catálogo,
  // ofertas, etc. Las rutas privadas sí la necesitan para refrescar cookies.
  if (!needsAuth(request.nextUrl.pathname) || !hasAuthCookie(request)) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { fetch: supabaseFetch },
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

  try {
    // Refresca la sesión de Supabase. `supabaseFetch` corta a los 5s para que
    // una caída de Auth no deje la petición (ni la instancia) bloqueada.
    await supabase.auth.getUser();
  } catch {
    // Sin sesión válida la ruta privada redirige a login; no bloqueamos.
  }

  return response;
}

export const config = {
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
