"use client";

import { Search } from "lucide-react";
import type { FormEvent } from "react";
import { buttonStyles } from "@/components/ui/button";
import { rememberSearch } from "@/components/catalog/recent-searches";

export function CatalogSearchForm({
  action,
  query,
  category,
  placeholder,
  label,
  buttonLabel,
}: {
  action: string;
  query?: string;
  category?: string;
  placeholder: string;
  label: string;
  buttonLabel: string;
}) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    rememberSearch(String(data.get("q") ?? ""));
  }

  return (
    <form
      action={action}
      method="get"
      role="search"
      onSubmit={handleSubmit}
      className="mt-8 flex w-full max-w-xl items-center gap-2"
    >
      {category ? (
        <input type="hidden" name="categoria" value={category} />
      ) : null}
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
          strokeWidth={2}
          aria-hidden
        />
        <input
          type="search"
          name="q"
          defaultValue={query ?? ""}
          placeholder={placeholder}
          aria-label={label}
          className="h-12 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
        />
      </div>
      <button type="submit" className={buttonStyles({ size: "lg" })}>
        {buttonLabel}
      </button>
    </form>
  );
}
