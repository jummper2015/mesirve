"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { uploadProductImage } from "@/app/actions/admin-image";
import { inputClass } from "@/components/admin/form-fields";
import { cn } from "@/lib/utils";

const MAX_SIZE = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

const UPLOAD_ERRORS: Record<string, string> = {
  missing: "Elige una foto primero.",
  type: "Formato no válido. Usa JPG, PNG, WebP o AVIF.",
  size: "La foto pesa más de 4 MB. Redúcela e inténtalo de nuevo.",
  storage: "No se pudo subir la foto. Inténtalo de nuevo.",
};

/**
 * Foto del producto o portada de categoría: subida real al Storage (con sesión
 * de admin) o URL externa. El valor final viaja en el campo oculto indicado.
 */
export function ImageField({
  initialUrl,
  name = "imageUrl",
  alt = "Vista previa de la foto",
  emptyLabel = "Sin foto: se usa el arte de la casa.",
  hint = "JPG, PNG, WebP o AVIF hasta 4 MB. Si no hay foto, el catálogo muestra el arte de la casa con las iniciales del producto.",
}: {
  initialUrl?: string | null;
  name?: string;
  alt?: string;
  emptyLabel?: string;
  hint?: string;
}) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [broken, setBroken] = useState(false);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!TYPES.includes(file.type)) {
      toast.error(UPLOAD_ERRORS.type);
      return;
    }
    if (file.size > MAX_SIZE) {
      toast.error(UPLOAD_ERRORS.size);
      return;
    }

    const data = new FormData();
    data.set("image", file);

    startTransition(async () => {
      const result = await uploadProductImage(data);
      if (!result.ok) {
        toast.error(UPLOAD_ERRORS[result.code] ?? UPLOAD_ERRORS.storage);
        return;
      }
      setBroken(false);
      setUrl(result.url);
      toast.success("Foto subida.");
    });
  }

  function clear() {
    setBroken(false);
    setUrl("");
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="grid gap-4 sm:grid-cols-[240px_1fr]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-cream">
        {url && !broken ? (
          // La vista previa admite cualquier URL; <img> evita configurar dominios.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={alt}
            onError={() => setBroken(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center text-[12px] leading-relaxed text-muted">
            <ImagePlus className="size-6 text-brand" strokeWidth={1.7} />
            {broken ? "La URL no carga una imagen." : emptyLabel}
          </span>
        )}

        {pending ? (
          <span className="absolute inset-0 flex items-center justify-center bg-surface/70 backdrop-blur-sm">
            <Loader2 className="size-5 animate-spin text-brand" />
          </span>
        ) : null}
      </div>

      <input type="hidden" name={name} value={url} />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={pending}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[12.5px] font-medium text-ink transition-colors hover:border-ink/20 hover:bg-cream disabled:opacity-50"
          >
            <ImagePlus className="size-4 text-brand" strokeWidth={1.8} />
            {pending ? "Subiendo…" : url ? "Cambiar foto" : "Subir foto"}
          </button>

          {url ? (
            <button
              type="button"
              onClick={clear}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-muted transition-colors hover:text-ink"
            >
              <X className="size-3.5" />
              Quitar
            </button>
          ) : null}

          <input
            ref={fileRef}
            type="file"
            accept={TYPES.join(",")}
            onChange={handleFile}
            className="sr-only"
          />
        </div>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            o pega una URL
          </span>
          <input
            value={url}
            onChange={(event) => {
              setBroken(false);
              setUrl(event.target.value.trim());
            }}
            maxLength={500}
            placeholder="https://…"
            className={cn(inputClass, "mt-1.5 text-[12.5px]")}
          />
        </label>

        <p className="text-[11.5px] leading-relaxed text-muted">{hint}</p>
      </div>
    </div>
  );
}
