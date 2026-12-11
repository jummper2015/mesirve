import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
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

  return postgres(resolved, {
    prepare: false,
    // Permite que las consultas paralelas usen conexiones distintas. Con
    // `max: 1` varias consultas simultáneas se encolan en un solo socket y una
    // respuesta perdida deja toda la instancia esperando. Si la URL no es del
    // pooler, no abrimos varias conexiones para no agotar el límite directo.
    max: pooled ? 3 : 1,
    idle_timeout: 20,
    max_lifetime: 60,
    connect_timeout: 10,
    keep_alive: 30,
    ssl: "require",
    onnotice: () => {},
  });
}

function createInstance() {
  const client = createClient();
  return { client, db: drizzle(client, { schema }) };
}

type Instance = ReturnType<typeof createInstance>;

/**
 * En desarrollo Next reevalúa módulos. Guardamos la instancia en globalThis
 * para no abrir conexiones nuevas en cada recarga: el pooler de Supabase
 * cierra las conexiones sobrantes con ECONNRESET.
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
