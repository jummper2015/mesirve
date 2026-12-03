"use client";

import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Borrado con confirmación. El servidor decide si borra de verdad o archiva
 * cuando la entidad está referenciada por pedidos.
 */
export function DeleteEntityButton({
  action,
  id,
  returnTo,
  title,
  description,
  label = "Eliminar",
  className,
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
  returnTo: string;
  title: string;
  description: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label || title}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-brand transition-colors hover:bg-brand-soft",
          className,
        )}
      >
        <Trash2 className="size-3.5" strokeWidth={1.9} />
        {label}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-entity-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
        >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
          />
          <div className="relative w-full max-w-sm rounded-card border border-line bg-surface p-5 shadow-soft">
            <h2
              id="delete-entity-title"
              className="font-display text-[22px] font-semibold tracking-tight text-ink"
            >
              {title}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              {description}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={cn(buttonStyles({ variant: "ghost", size: "sm" }))}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => formRef.current?.requestSubmit()}
                className={cn(
                  buttonStyles({ variant: "danger", size: "sm" }),
                  "gap-1.5",
                )}
              >
                <Trash2 className="size-3.5" strokeWidth={2} />
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <form ref={formRef} action={action} className="hidden">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="returnTo" value={returnTo} />
      </form>
    </>
  );
}
