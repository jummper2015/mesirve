"use client";

import { useLocale } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export function LanguageToggle() {
  const pathname = usePathname();
  const locale = useLocale();

  return (
    <div className="flex items-center rounded-full border border-line bg-surface p-0.5">
      {routing.locales.map((item) => (
        <Link
          key={item}
          href={pathname}
          locale={item}
          aria-current={item === locale ? "true" : undefined}
          className={cn(
            "rounded-full px-2 py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors",
            item === locale
              ? "bg-ink text-cream"
              : "text-muted hover:text-ink",
          )}
        >
          {item}
        </Link>
      ))}
    </div>
  );
}
