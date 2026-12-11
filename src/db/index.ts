import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Supabase recomienda el pooler en modo transacción (puerto 6543) para
 * funciones serverless: la conexión no queda reservada entre consultas y una
 * petición colgada no bloquea las siguientes. El modo sesión (5432) mantiene
 * una conexión del pooler atada al cliente y es el que nos dejó una consulta
 * en `ClientRead` bloqueando la instancia.
 */
function resolveConnectionString(raw: string) {
  try {
    const url = new URL(raw);
    if (url.hostname.endsWith(".pooler.supabase.com") && url.port === "5432") {
      url.port = "6543";
    }
    return url.toString();
  } catch {
    return raw;
  }
}

function createClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.",
    );
  }

  const resolved = resolveConnectionString(connectionString);
  const pooled = resolved.includes(".pooler.supabase.com");

  // `pg` encola las consultas por conexión en vez de enviarlas en pipeline.
  // Postgres.js enviaba varias consultas por el mismo socket y Supavisor se
  // quedaba esperando un Bind que el cliente nunca mandaba (`ClientRead`).
  const pool = new Pool({
    connectionString: resolved,
    // Si la URL no es del pooler, no abrimos varias conexiones para no agotar
    // el límite directo de Supabase.
    max: pooled ? 3 : 1,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    maxLifetimeSeconds: 60,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
    statement_timeout: 15_000,
    query_timeout: 20_000,
    idle_in_transaction_session_timeout: 15_000,
    application_name: "mesirve",
    // Supabase exige TLS en el pooler. La CA del pooler no está disponible en
    // la función serverless, así que ciframos sin validar la cadena local.
    ssl: { rejectUnauthorized: false },
    allowExitOnIdle: true,
  });

  return { client: pool, db: drizzle(pool, { schema }) };
}

function createInstance() {
  return createClient();
}

type Instance = ReturnType<typeof createInstance>;

/**
 * En desarrollo Next reevalúa módulos. Guardamos la instancia en globalThis
 * para no abrir conexiones nuevas en cada recarga.
 */
const globalForDb = globalThis as unknown as { __mesirveDb?: Instance };

function instance(): Instance {
  globalForDb.__mesirveDb ??= createInstance();
  return globalForDb.__mesirveDb;
}

export const db = new Proxy({} as Instance["db"], {
  get(_target, prop) {
    const inner = instance().db as unknown as Record<string | symbol, unknown>;
    const value = inner[prop];
    return typeof value === "function" ? value.bind(inner) : value;
  },
});

export function getClient() {
  return instance().client;
}
