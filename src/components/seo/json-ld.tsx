type JsonLdData = Record<string, unknown> | Record<string, unknown>[];

/**
 * JSON-LD no es código ejecutable: se renderiza como script nativo.
 * Escapamos "<" para que un nombre de producto no pueda cerrar la etiqueta.
 */
export function JsonLd({ data }: { data: JsonLdData }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
