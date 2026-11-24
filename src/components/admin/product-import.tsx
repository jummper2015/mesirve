"use client";

import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useActionState, useMemo, useRef, useState } from "react";
import { importProducts } from "@/app/actions/admin-import";
import { labelClass, textareaClass } from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import {
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  INITIAL_IMPORT_STATE,
  buildTemplateCsv,
  parseProductCsv,
  type ImportIssue,
} from "@/lib/product-import";
import { cn } from "@/lib/utils";

function usd(cents: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function IssueList({ issues }: { issues: ImportIssue[] }) {
  const visible = issues.slice(0, 20);

  return (
    <ul className="mt-2 space-y-1 text-[12px] leading-relaxed">
      {visible.map((issue, index) => (
        <li key={`${issue.line}-${index}`}>
          <span className="font-mono font-medium">Fila {issue.line}</span>
          <span className="text-muted"> · </span>
          {issue.message}
        </li>
      ))}
      {issues.length > visible.length ? (
        <li className="text-muted">
          …y {issues.length - visible.length} fila
          {issues.length - visible.length === 1 ? "" : "s"} más.
        </li>
      ) : null}
    </ul>
  );
}

export function ProductImport() {
  const [state, formAction, pending] = useActionState(
    importProducts,
    INITIAL_IMPORT_STATE,
  );
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const templateRef = useRef<HTMLTextAreaElement>(null);

  const parsed = useMemo(() => parseProductCsv(text), [text]);
  const hasInput = text.trim().length > 0;
  const headerError = hasInput ? parsed.headerError : null;
  const canImport =
    hasInput &&
    !headerError &&
    parsed.rows.length > 0 &&
    parsed.issues.length === 0 &&
    !pending;

  async function handleFile(file: File | null) {
    if (!file) return;

    setFileError(null);

    if (file.size > IMPORT_MAX_BYTES) {
      setFileName(file.name);
      setText("");
      setFileError("El archivo supera los 2 MB.");
      return;
    }

    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setFileName(file.name);
      setText("");
      setFileError(
        "Usa un archivo .csv. En Excel: Archivo → Guardar como → CSV UTF-8.",
      );
      return;
    }

    setFileName(file.name);
    setText(await file.text());
  }

  function handleText(value: string) {
    setText(value);
    setFileName(null);
    setFileError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function copyTemplate() {
    setCopyError(null);
    const csv = buildTemplateCsv();

    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      return;
    } catch {
      // El portapapeles puede estar bloqueado (iframe, permisos); probamos
      // el método clásico antes de pedirle al usuario que copie a mano.
    }

    try {
      const area = document.createElement("textarea");
      area.value = csv;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();

      if (ok) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
        return;
      }
    } catch {
      // Sin portapapeles: mostramos la plantilla seleccionada.
    }

    if (detailsRef.current) detailsRef.current.open = true;
    templateRef.current?.focus();
    templateRef.current?.select();
    setCopyError(
      "El navegador bloqueó el portapapeles. La plantilla ya está seleccionada: pulsa Ctrl+C (o ⌘C) para copiarla.",
    );
  }

  return (
    <div className="space-y-6">
      {state.status === "ok" ? (
        <div
          role="status"
          className="rounded-card border border-leaf/20 bg-leaf/10 p-4 text-[13px] leading-relaxed text-leaf"
        >
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-4 shrink-0" strokeWidth={2} />
            Importación completada
          </p>
          <p className="mt-1">
            {state.created} producto{state.created === 1 ? "" : "s"} creado
            {state.created === 1 ? "" : "s"} · {state.updated} actualizado
            {state.updated === 1 ? "" : "s"}.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-4">
            <Link
              href="/admin/catalogo"
              className="font-semibold underline underline-offset-2"
            >
              Ver catálogo
            </Link>
            <a
              href="/catalogo"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline underline-offset-2"
            >
              Ver tienda
            </a>
          </div>
        </div>
      ) : null}

      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-card border border-brand/20 bg-brand-soft p-4 text-[13px] leading-relaxed text-brand"
        >
          <p className="font-semibold">{state.message}</p>
          {state.issues.length > 0 ? (
            <IssueList issues={state.issues} />
          ) : null}
        </div>
      ) : null}

      <form action={formAction} className="space-y-5">
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
                Archivo CSV
              </h2>
              <p className="mt-1 text-[12px] text-muted">
                Hasta {IMPORT_MAX_ROWS} productos por importación.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyTemplate}
                className={cn(
                  buttonStyles({ variant: "outline", size: "sm" }),
                  "gap-1.5",
                )}
              >
                {copied ? (
                  <Check className="size-3.5" strokeWidth={2} />
                ) : (
                  <Copy className="size-3.5" strokeWidth={2} />
                )}
                {copied ? "Copiado" : "Copiar plantilla"}
              </button>
              <a
                href="/admin/catalogo/importar/plantilla"
                download
                className={cn(
                  buttonStyles({ variant: "outline", size: "sm" }),
                  "gap-1.5",
                )}
              >
                <Download className="size-3.5" strokeWidth={2} />
                Descargar CSV
              </a>
            </div>
          </div>

          {copyError ? (
            <p
              role="alert"
              className="mt-2 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12px] leading-relaxed text-brand"
            >
              {copyError}
            </p>
          ) : null}

          <details
            ref={detailsRef}
            className="mt-3 rounded-xl border border-line bg-cream/30 px-3.5 py-2.5"
          >
            <summary className="cursor-pointer text-[11.5px] font-medium text-muted">
              Ver plantilla para copiar a mano
            </summary>
            <textarea
              ref={templateRef}
              readOnly
              value={buildTemplateCsv()}
              rows={5}
              spellCheck={false}
              aria-label="Contenido de la plantilla CSV"
              onFocus={(event) => event.currentTarget.select()}
              className={cn(textareaClass, "mt-2 font-mono text-[11px]")}
            />
          </details>

          <label
            htmlFor="product-csv"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void handleFile(event.dataTransfer.files?.[0] ?? null);
            }}
            className="mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-line bg-cream/40 px-4 py-8 text-center transition-colors hover:border-brand/40 hover:bg-brand-soft/30"
          >
            <FileSpreadsheet
              className="size-6 text-brand"
              strokeWidth={1.6}
            />
            <span className="text-[13px] font-medium text-ink">
              {fileName ?? "Elegir archivo CSV"}
            </span>
            <span className="text-[11.5px] text-muted">
              Arrastra el archivo aquí o haz clic · máx. 2 MB
            </span>
            <input
              ref={fileRef}
              id="product-csv"
              type="file"
              name="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(event) => {
                void handleFile(event.target.files?.[0] ?? null);
              }}
            />
          </label>

          {fileError ? (
            <p
              role="alert"
              className="mt-2 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand"
            >
              {fileError}
            </p>
          ) : null}

          <div className="mt-4">
            <label htmlFor="csv" className={labelClass}>
              O pega el contenido
            </label>
            <textarea
              id="csv"
              name="csv"
              value={text}
              onChange={(event) => handleText(event.target.value)}
              rows={7}
              spellCheck={false}
              placeholder={"slug;nombre_es;precio_usd;categoria\npollo-asado;Pollo asado;12.50;platos"}
              className={cn(textareaClass, "mt-1.5 font-mono text-[12px]")}
            />
          </div>
        </section>

        {hasInput ? (
          <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[19px] font-semibold tracking-tight text-ink">
                Vista previa
              </h2>
              <p className="text-[11.5px] text-muted">
                {parsed.rows.length} fila
                {parsed.rows.length === 1 ? "" : "s"} lista
                {parsed.rows.length === 1 ? "" : "s"} · {parsed.issues.length}{" "}
                con error{parsed.issues.length === 1 ? "" : "es"}
              </p>
            </div>

            {headerError ? (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand"
              >
                {headerError}
              </p>
            ) : null}

            {parsed.issues.length > 0 ? (
              <div
                role="alert"
                className="mt-3 rounded-xl bg-brand-soft px-3.5 py-2.5 text-brand"
              >
                <IssueList issues={parsed.issues} />
              </div>
            ) : null}

            {parsed.rows.length > 0 ? (
              <>
                <div className="mt-4 overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[560px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-line bg-cream/60 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                        <th className="px-3 py-2">Fila</th>
                        <th className="px-3 py-2">Producto</th>
                        <th className="px-3 py-2">Categoría</th>
                        <th className="px-3 py-2 text-right">Precio</th>
                        <th className="px-3 py-2">Oferta</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.rows.slice(0, 10).map((row) => {
                        const discount = row.compareAtCents
                          ? Math.round(
                              (1 - row.priceCents / row.compareAtCents) * 100,
                            )
                          : 0;

                        return (
                          <tr
                            key={`${row.line}-${row.slug}`}
                            className="border-b border-line/70 last:border-0"
                          >
                            <td className="px-3 py-2 align-top font-mono text-[11px] text-muted">
                              {row.line}
                            </td>
                            <td className="px-3 py-2 align-top">
                              <span className="font-medium text-ink">
                                {row.nameEs}
                              </span>
                              <span className="mt-0.5 block font-mono text-[10.5px] text-muted">
                                /{row.slug}
                              </span>
                            </td>
                            <td className="px-3 py-2 align-top text-muted">
                              {row.category || "Sin categoría"}
                            </td>
                            <td className="px-3 py-2 align-top text-right tabular-nums font-medium text-ink">
                              {usd(row.priceCents)}
                            </td>
                            <td className="px-3 py-2 align-top">
                              {discount > 0 ? (
                                <span className="inline-flex rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-semibold text-brand">
                                  −{discount}%
                                </span>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {parsed.rows.length > 10 ? (
                  <p className="mt-2 text-[11.5px] text-muted">
                    Mostrando 10 de {parsed.rows.length} filas listas.
                  </p>
                ) : null}
              </>
            ) : null}
          </section>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11.5px] text-muted">
            Los enlaces existentes se actualizan; los nuevos se crean.
          </p>
          <button
            type="submit"
            disabled={!canImport}
            className={cn(buttonStyles({ size: "md" }), "gap-1.5")}
          >
            <Upload className="size-4" strokeWidth={2} />
            {pending
              ? "Importando…"
              : `Importar ${parsed.rows.length} producto${
                  parsed.rows.length === 1 ? "" : "s"
                }`}
          </button>
        </div>
      </form>

      <section className="rounded-card border border-line bg-cream/40 p-5 text-[12.5px] leading-relaxed">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          Antes de importar
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-4 text-muted">
          <li>
            Obligatorias: <code className="font-mono text-ink">nombre_es</code> y{" "}
            <code className="font-mono text-ink">precio_usd</code>. El{" "}
            <code className="font-mono text-ink">slug</code> se genera del
            nombre si lo dejas vacío.
          </li>
          <li>
            El <code className="font-mono text-ink">slug</code> identifica el
            producto: si ya existe se actualiza; si no, se crea.
          </li>
          <li>
            Al actualizar solo se tocan las columnas del archivo. Una celda
            vacía borra el valor (descripción, oferta, foto) o vuelve a «sí»
            (disponible/activo).
          </li>
          <li>
            Categoría por enlace o nombre exacto (por ejemplo{" "}
            <code className="font-mono text-ink">platos</code>); debe existir.
          </li>
          <li>
            Excel: «Guardar como» → CSV UTF-8. Se aceptan comas, punto y coma o
            tabuladores como separador.
          </li>
          <li>
            La plantilla trae dos filas de ejemplo: bórralas antes de importar
            tu catálogo.
          </li>
        </ul>
      </section>
    </div>
  );
}
