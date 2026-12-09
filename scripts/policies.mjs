/**
 * Aplica supabase/policies.sql (RLS idempotente).
 * Uso: npm run db:policies
 */
import { readFileSync } from "node:fs";
import postgres from "postgres";

const url = process.env.DATABASE_URL ?? "";

if (!url) {
  console.error("✗ DATABASE_URL vacío");
  process.exit(1);
}

const sql = postgres(url, {
  prepare: false,
  max: 1,
  ssl: "require",
  onnotice: () => {},
});

try {
  const policy = readFileSync("supabase/policies.sql", "utf8");
  // El script es largo y el pooler de Supabase corta a los 2 minutos.
  await sql`set statement_timeout = 0`;
  await sql.unsafe(policy);

  const [{ tables }] = await sql`
    select count(*)::int as tables from pg_tables
    where schemaname = 'public' and rowsecurity = true
  `;
  const [{ policies }] = await sql`
    select count(*)::int as policies from pg_policies where schemaname = 'public'
  `;

  console.log(`✓ RLS aplicado · ${tables} tablas protegidas · ${policies} políticas`);
} catch (error) {
  console.error("✗ ERROR:", error.message);
  if (error.detail) console.error("  detalle:", error.detail);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 }).catch(() => {});
}
