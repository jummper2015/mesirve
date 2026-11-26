"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ClocheMark } from "@/components/ui/cloche-mark";
import { buttonStyles } from "@/components/ui/button";

export default function AdminError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[admin] error de panel", error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error
      ? (error as Error & { digest?: string }).digest
      : undefined;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col items-center justify-center px-6 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-brand-soft">
        <ClocheMark className="size-7 text-brand" />
      </span>

      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
        Panel
      </p>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink">
        No pudimos cargar esta sección
      </h1>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">
        Puede ser un fallo momentáneo de conexión con la base de datos. Vuelve
        a intentarlo; si sigue pasando, revisa el estado de Supabase.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className={buttonStyles({ size: "lg" })}
        >
          Reintentar
        </button>
        <Link
          href="/admin"
          className={buttonStyles({ variant: "outline", size: "lg" })}
        >
          Volver al panel
        </Link>
      </div>

      {digest ? (
        <p className="mt-8 text-[11px] text-muted">
          Referencia: <span className="font-mono">{digest}</span>
        </p>
      ) : null}
    </div>
  );
}
