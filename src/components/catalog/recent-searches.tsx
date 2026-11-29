"use client";

import { useMemo, useSyncExternalStore } from "react";
import { Link } from "@/i18n/navigation";

const KEY = "mesirve.searches.v1";
const EVENT = "mesirve:searches";
const LIMIT = 5;

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(EVENT, onStoreChange);
  };
}

function getSnapshot() {
  return localStorage.getItem(KEY) ?? "[]";
}

function getServerSnapshot() {
  return "[]";
}

function parseTerms(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((term): term is string => typeof term === "string")
      .slice(0, LIMIT);
  } catch {
    return [];
  }
}

/** Guarda las últimas búsquedas en el dispositivo y las muestra como atajos. */
export function RecentSearches({ label }: { label: string }) {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const terms = useMemo(() => parseTerms(raw), [raw]);

  if (terms.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
      <span className="font-medium">{label}</span>
      {terms.map((term) => (
        <Link
          key={term}
          href={`/catalogo?q=${encodeURIComponent(term)}`}
          className="rounded-full border border-line bg-surface px-2.5 py-1 transition-colors hover:text-ink"
        >
          {term}
        </Link>
      ))}
    </div>
  );
}

export function rememberSearch(term: string) {
  const normalized = term.trim();
  if (!normalized) return;

  try {
    const stored = parseTerms(localStorage.getItem(KEY) ?? "[]");
    const next = [
      normalized,
      ...stored.filter(
        (item) => item.toLowerCase() !== normalized.toLowerCase(),
      ),
    ].slice(0, LIMIT);
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // El historial es una mejora progresiva: si falla, la búsqueda sigue.
  }
}
