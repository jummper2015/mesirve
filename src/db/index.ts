import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

function createClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.",
    );
  }

  return postgres(connectionString, {
    prepare: false,
    max: 1,
    idle_timeout: 10,
    connect_timeout: 15,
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
