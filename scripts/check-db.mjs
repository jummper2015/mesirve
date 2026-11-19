/**
 * Verifica la conexión a Supabase sin exponer credenciales.
 * Uso: npm run db:check
 */
import postgres from "postgres";

const url = process.env.DATABASE_URL;

if (!url) {
  console.error("✗ DATABASE_URL está vacío en .env.local");
  process.exit(1);
}

function sanitize(message) {
  let out = String(message).replaceAll(url, "[DATABASE_URL]");

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey && serviceKey.length > 8) {
    out = out.replaceAll(serviceKey, "[SERVICE_KEY]");
  }

  let password = "";
  try {
    password = decodeURIComponent(new URL(url).password ?? "");
  } catch {
    password = "";
  }
  if (password.length > 2) {
    out = out.replaceAll(password, "[PASSWORD]");
  }

  out = out.replace(/:\/\/([^:/@]+):[^@]*@/g, "://$1:[REDACTED]@");
  return out;
}

function describe(raw) {
  try {
    const parsed = new URL(raw);
    return {
      host: parsed.hostname,
      port: parsed.port || "(default)",
      user: parsed.username,
      database: parsed.pathname.replace("/", "") || "(default)",
      passwordLength: decodeURIComponent(parsed.password ?? "").length,
      looksEncoded: /%[0-9A-F]{2}/i.test(parsed.password ?? ""),
    };
  } catch {
    return { parseError: true };
  }
}

const target = describe(url);
console.log("Destino:");
console.log("  host:", target.host);
console.log("  puerto:", target.port);
console.log("  usuario:", target.user);
console.log("  base:", target.database);
console.log("  longitud de contraseña:", target.passwordLength);
if (target.parseError) {
  console.log("  ⚠ la cadena no tiene formato de URL válido");
}

const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });

try {
  const [info] = await sql`select current_database() as db, version() as version`;
  const [tables] = await sql`
    select count(*)::int as n
    from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
  `;
  const [applied] = await sql`
    select count(*)::int as n
    from information_schema.tables
    where table_schema = 'drizzle'
  `.catch(() => [{ n: 0 }]);

  console.log("");
  console.log("✓ conectado");
  console.log("  base de datos:", info.db);
  console.log("  motor:", String(info.version).split(",")[0]);
  console.log("  tablas en public:", tables.n);
  console.log("  migraciones aplicadas:", applied.n);
} catch (error) {
  console.log("");
  console.error("✗ ERROR:", sanitize(error.message));
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 }).catch(() => {});
}
