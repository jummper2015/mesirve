/**
 * Aplica las migraciones de ./drizzle usando el migrador de Drizzle.
 * Equivalente a `drizzle-kit migrate`, pero con errores legibles.
 * Uso: node --env-file=.env.local scripts/migrate.mjs
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL, {
  prepare: false,
  max: 1,
  ssl: "require",
  onnotice: () => {},
});

try {
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  const [{ n }] = await sql`
    select count(*)::int as n from pg_tables where schemaname = 'public'
  `;
  console.log(`✓ migraciones aplicadas · ${n} tablas en public`);
} catch (error) {
  console.error("✗ ERROR:", error.message);
  if (error.cause?.message) console.error("  causa:", error.cause.message);
  if (error.query) console.error("  query:", String(error.query).slice(0, 400));
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 }).catch(() => {});
}
