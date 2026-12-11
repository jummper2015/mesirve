/**
 * Supabase Auth no debe poder colgar una petición indefinidamente. En
 * producción vimos peticiones de admin esperando minutos a que el servicio de
 * Auth respondiera; con este límite la tienda sigue funcionando y, como mucho,
 * el usuario vuelve a iniciar sesión.
 */
const SUPABASE_FETCH_TIMEOUT_MS = 5_000;

export const supabaseFetch: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(SUPABASE_FETCH_TIMEOUT_MS);
  const signal = init?.signal
    ? AbortSignal.any([init.signal, timeout])
    : timeout;

  return fetch(input, { ...init, signal });
};
