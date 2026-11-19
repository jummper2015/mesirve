/**
 * Borra todas las tablas de `public` y el historial de migraciones (solo desarrollo).
 * Uso: node --env-file=.env.local scripts/drop-all.mjs
 */
import postgres from "postgres";

const url = process.env.DATABASE_URL ?? "";
const DEV_REF = "llvitylrcwiwsxnjvyvv";

if (!url.includes(DEV_REF)) {
  console.error("✗ Abortado: DATABASE_URL no apunta al proyecto de desarrollo.");
  process.exit(1);
}

const sql = postgres(url, { prepare: false, max: 1, ssl: "require" });

try {
  await sql.unsafe(`
    do $$
    declare r record;
    begin
      for r in select tablename from pg_tables where schemaname = 'public' loop
        execute 'drop table if exists public.' || quote_ident(r.tablename) || ' cascade';
      end loop;
    end $$;
  `);
  await sql.unsafe(`
    do $$
    declare r record;
    begin
      for r in
        select t.typname
        from pg_type t
        join pg_namespace n on n.oid = t.typnamespace
        where n.nspname = 'public' and t.typtype = 'e'
      loop
        execute 'drop type if exists public.' || quote_ident(r.typname) || ' cascade';
      end loop;
    end $$;
  `);
  await sql.unsafe(`drop schema if exists drizzle cascade`);
  console.log("✓ public limpio (tablas y enums) e historial de migraciones borrado");
} catch (error) {
  console.error("✗ ERROR:", error.message);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 }).catch(() => {});
}
