import { ExternalLink, LogOut } from "lucide-react";
import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { buttonStyles } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireAdmin();

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/admin/pedidos"
              className="flex items-baseline gap-2"
            >
              <span className="font-display text-[21px] font-semibold tracking-tight text-ink">
                MESIRVE
              </span>
              <span className="rounded-full border border-line bg-cream px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                Admin
              </span>
            </Link>

            <nav className="hidden items-center gap-5 text-[13px] font-medium sm:flex">
              <Link
                href="/admin/pedidos"
                className="text-muted transition-colors hover:text-ink"
              >
                Pedidos
              </Link>
              <Link
                href="/admin/usuarios"
                className="text-muted transition-colors hover:text-ink"
              >
                Usuarios
              </Link>
              <Link
                href="/admin/catalogo"
                className="text-muted transition-colors hover:text-ink"
              >
                Catálogo
              </Link>
              <Link
                href="/admin/categorias"
                className="text-muted transition-colors hover:text-ink"
              >
                Categorías
              </Link>
              <Link
                href="/admin/combos"
                className="text-muted transition-colors hover:text-ink"
              >
                Combos
              </Link>
              <Link
                href="/admin/ofertas"
                className="text-muted transition-colors hover:text-ink"
              >
                Ofertas
              </Link>
              <Link
                href="/admin/cupones"
                className="text-muted transition-colors hover:text-ink"
              >
                Cupones
              </Link>
              <Link
                href="/admin/gestores"
                className="text-muted transition-colors hover:text-ink"
              >
                Gestores
              </Link>
              <Link
                href="/admin/campanas"
                className="text-muted transition-colors hover:text-ink"
              >
                Campañas
              </Link>
              <Link
                href="/admin/puntos"
                className="text-muted transition-colors hover:text-ink"
              >
                Fidelidad
              </Link>
              <Link
                href="/admin/operacion"
                className="text-muted transition-colors hover:text-ink"
              >
                Operación
              </Link>
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-muted transition-colors hover:text-ink"
              >
                Ver tienda
                <ExternalLink className="size-3.5" strokeWidth={1.8} />
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden max-w-[200px] truncate text-[11.5px] text-muted md:block">
              {profile.email}
            </span>
            <form action={signOut}>
              <button
                type="submit"
                className={cn(buttonStyles({ variant: "outline", size: "sm" }))}
              >
                <LogOut className="size-3.5" strokeWidth={2} />
                Salir
              </button>
            </form>
          </div>
        </div>

        <nav className="border-t border-line sm:hidden">
          <div className="mx-auto flex w-full max-w-[1180px] items-center gap-5 overflow-x-auto px-4 py-2.5 text-[12.5px] font-medium">
            <Link
              href="/admin/pedidos"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Pedidos
            </Link>
            <Link
              href="/admin/usuarios"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Usuarios
            </Link>
            <Link
              href="/admin/catalogo"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Catálogo
            </Link>
            <Link
              href="/admin/categorias"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Categorías
            </Link>
            <Link
              href="/admin/combos"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Combos
            </Link>
            <Link
              href="/admin/ofertas"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Ofertas
            </Link>
            <Link
              href="/admin/cupones"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Cupones
            </Link>
            <Link
              href="/admin/gestores"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Gestores
            </Link>
            <Link
              href="/admin/campanas"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Campañas
            </Link>
            <Link
              href="/admin/puntos"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Fidelidad
            </Link>
            <Link
              href="/admin/operacion"
              className="shrink-0 text-muted transition-colors hover:text-ink"
            >
              Operación
            </Link>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 text-muted transition-colors hover:text-ink"
            >
              Ver tienda
              <ExternalLink className="size-3.5" strokeWidth={1.8} />
            </a>
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </>
  );
}
