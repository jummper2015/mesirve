/** Solo permite volver a rutas internas; evita open redirects. */
export function safeNextPath(
  value: string | null | undefined,
  fallback = "/cuenta",
): string {
  if (!value) return fallback;
  return value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

export const AUTH_ERROR_CODES = [
  "missing",
  "invalid",
  "unverified",
  "signup",
  "email_taken",
  "weak_password",
  "password_mismatch",
  "rate_limit",
  "code",
  "resend",
  "google",
  "oauth",
  "login",
  "unknown",
] as const;

export function authErrorKey(value: string | null | undefined) {
  return AUTH_ERROR_CODES.includes(
    value as (typeof AUTH_ERROR_CODES)[number],
  )
    ? (value as (typeof AUTH_ERROR_CODES)[number])
    : "unknown";
}
