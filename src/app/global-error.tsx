"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Último cinturón: cubre fallos del layout raíz. No hereda estilos ni fuentes,
 * así que usa estilos en línea y un mensaje bilingüe mínimo.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[app] error global", error);
  }, [error]);

  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: "24px",
          background: "#FBF7F2",
          color: "#14110F",
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
          textAlign: "center",
        }}
      >
        <main style={{ maxWidth: "560px" }}>
          <div
            aria-hidden="true"
            style={{
              width: "56px",
              height: "56px",
              margin: "0 auto",
              borderRadius: "999px",
              background: "#FBE9E1",
              color: "#E04E22",
              display: "grid",
              placeItems: "center",
              fontSize: "26px",
            }}
          >
            ◠
          </div>

          <p
            style={{
              margin: "24px 0 0",
              fontSize: "11px",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#6E655C",
            }}
          >
            MESIRVE
          </p>
          <h1
            style={{
              margin: "10px 0 0",
              fontSize: "32px",
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
            }}
          >
            Algo salió mal
          </h1>
          <p style={{ margin: "12px 0 0", color: "#6E655C", lineHeight: 1.6 }}>
            No pudimos cargar la tienda. Inténtalo de nuevo en unos segundos.
            <br />
            <span style={{ fontSize: "14px" }}>
              We couldn&apos;t load the store. Please try again in a few
              seconds.
            </span>
          </p>

          <div
            style={{
              marginTop: "28px",
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={() => retry()}
              style={{
                border: 0,
                borderRadius: "10px",
                padding: "12px 18px",
                background: "#E04E22",
                color: "#fff",
                font: "inherit",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Reintentar / Try again
            </button>
            <Link
              href="/"
              style={{
                borderRadius: "10px",
                padding: "12px 18px",
                border: "1px solid #E8DFD5",
                background: "#fff",
                color: "#14110F",
                font: "inherit",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Inicio / Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
