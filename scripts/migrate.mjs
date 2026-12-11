/**
 * Aplica las migraciones de ./drizzle usando el migrador de Drizzle.
 * Usa `pg` y el puerto de sesión del pooler (5432) para evitar el bloqueo que
 * Supavisor produce al ejecutar DDL dentro de una transacción en el puerto 6543.
 * Uso: node --env-file=.env.local scripts/migrate.mjs
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const url = new URL(process.env.DATABASE_URL ?? "");
if (!url.hostname) {
  console.error("✗ ERROR: DATABASE_URL no está configurada.");
  process.exit(1);
}

// Las migraciones necesitan una conexión de sesión, no el pooler transaccional.
if (url.hostname.endsWith(".pooler.supabase.com")) {
  url.port = "5432";
}

const pool = new pg.Pool({
  connectionString: url.toString(),
  max: 1,
  connectionTimeoutMillis: 15_000,
  statement_timeout: 30_000,
  query_timeout: 30_000,
  ssl: { rejectUnauthorized: false },
  application_name: "mesirve-migrate",
});

try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  const result = await pool.query(
    "select count(*)::int as n from pg_tables where schemaname = 'public'",
  );
  console.log(`✓ migraciones aplicadas · ${result.rows[0].n} tablas en public`);
} catch (error) {
  console.error("✗ ERROR:", error.message);
  if (error.cause?.message) console.error("  causa:", error.cause.message);
  if (error.query) console.error("  query:", String(error.query).slice(0, 400));
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => {});
}
