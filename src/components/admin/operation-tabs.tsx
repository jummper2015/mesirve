"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/operacion", label: "Resumen" },
  { href: "/admin/operacion/tarifas", label: "Tarifas" },
  { href: "/admin/operacion/zonas", label: "Zonas" },
  { href: "/admin/operacion/franjas", label: "Franjas" },
  { href: "/admin/operacion/pagos", label: "Pagos" },
] as const;

export function OperationTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Operación"
      className="mb-6 flex items-center gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1"
    >
      {TABS.map((tab) => {
        const active =
          tab.href === "/admin/operacion"
            ? pathname === tab.href
            : pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-2 text-[12px] font-medium transition-colors",
              active
                ? "bg-ink text-cream"
                : "text-muted hover:bg-cream hover:text-ink",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
