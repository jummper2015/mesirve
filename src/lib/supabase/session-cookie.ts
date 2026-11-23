/**
 * Supabase firma los JWT con la hora de sus servidores. Si el reloj local va
 * adelantado, la sesión nace "caducada" y supabase-js intenta refrescarla en
 * cada request; dos refrescos simultáneos rotan el token y cierran la sesión
 * ("Invalid Refresh Token: Already Used").
 *
 * Ajustamos solo el `expires_at` guardado en la cookie usando el `iat`/`exp`
 * del propio JWT. El token no se modifica y cuando los relojes están en hora
 * el margen es cero, así que en producción no cambia nada.
 */
type StoredSession = {
  access_token?: string;
  expires_at?: number;
};

function decodePayload(token: string): { iat?: number; exp?: number } | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function adjustSessionCookie(raw: string): string {
  if (!raw) return raw;

  const isBase64 = raw.startsWith("base64-");
  const encoded = isBase64 ? raw.slice("base64-".length) : raw;

  let session: StoredSession;
  try {
    session = JSON.parse(
      isBase64
        ? Buffer.from(encoded, "base64url").toString("utf8")
        : encoded,
    ) as StoredSession;
  } catch {
    // Cookie troceada o formato desconocido: no la tocamos.
    return raw;
  }

  if (!session.access_token || typeof session.expires_at !== "number") {
    return raw;
  }

  const payload = decodePayload(session.access_token);
  const iat = Number(payload?.iat);
  const exp = Number(payload?.exp);
  if (!iat || !exp) return raw;

  const skew = Math.floor(Date.now() / 1000) - iat;
  if (skew < 30) return raw;

  session.expires_at = exp + skew;

  const json = JSON.stringify(session);
  return isBase64 ? `base64-${Buffer.from(json).toString("base64url")}` : json;
}
