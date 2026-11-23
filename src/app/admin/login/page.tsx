import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signIn } from "@/app/actions/auth";
import { buttonStyles } from "@/components/ui/button";
import { getAdminUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Acceso" };

const ERRORS: Record<string, string> = {
  missing: "Escribe tu email y contraseña.",
  invalid: "Email o contraseña incorrectos.",
  forbidden: "Esa cuenta no tiene permisos de administrador.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const admin = await getAdminUser();
  if (admin) redirect("/admin/pedidos");

  const { error } = await searchParams;
  const message = error ? (ERRORS[error] ?? ERRORS.invalid) : null;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-[400px]">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-brand" />
          <span className="font-display text-[24px] font-semibold tracking-tight text-ink">
            MESIRVE
          </span>
          <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-muted">
            Admin
          </span>
        </div>

        <div className="mt-6 rounded-card border border-line bg-surface p-6 shadow-[0_24px_60px_-40px_rgba(20,17,15,0.35)]">
          <h1 className="font-display text-[26px] font-semibold leading-tight tracking-tight text-ink">
            Acceso al backoffice
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            Revisa pagos y mueve los pedidos. Solo administradores.
          </p>

          {message ? (
            <p className="mt-4 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
              {message}
            </p>
          ) : null}

          <form action={signIn} className="mt-5 space-y-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Email
              </span>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="admin@mesirve.com"
                className="h-11 w-full rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-brand/60 focus:bg-surface"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Contraseña
              </span>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-brand/60 focus:bg-surface"
              />
            </label>

            <button
              type="submit"
              className={cn(buttonStyles({ size: "lg" }), "w-full")}
            >
              <Lock className="size-4" strokeWidth={2} />
              Entrar
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-[11px] text-muted">
          Acceso privado · MESIRVE
        </p>
      </div>
    </main>
  );
}
