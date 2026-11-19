/**
 * Prueba varias cadenas de conexión derivadas de DATABASE_URL y reporta
 * cuál responde. Nunca imprime la contraseña.
 * Si una funciona, reescribe el host/puerto en .env.local.
 */
import { readFileSync, writeFileSync } from "node:fs";
import postgres from "postgres";

const raw = process.env.DATABASE_URL;
if (!raw) {
  console.error("DATABASE_URL vacío");
  process.exit(1);
}

const parsed = new URL(raw);
const ref = (parsed.username.split(".")[1] ?? "").trim();

const candidates = [
  { label: "pooler aws-1 us-east-2", host: "aws-1-us-east-2.pooler.supabase.com", port: 6543 },
  { label: "pooler aws-0 us-east-2", host: "aws-0-us-east-2.pooler.supabase.com", port: 6543 },
  { label: "actual", host: parsed.hostname, port: Number(parsed.port || 5432) },
];

let working = null;

for (const candidate of candidates) {
  const url = `${parsed.protocol}//${parsed.username}:${parsed.password}@${candidate.host}:${candidate.port}${parsed.pathname}`;
  const sql = postgres(url, {
    prepare: false,
    max: 1,
    connect_timeout: 10,
    ssl: "require",
  });

  const started = Date.now();
  try {
    const [row] = await sql`select current_database() as db, version() as version`;
    console.log(
      `✓ ${candidate.label} (${candidate.host}:${candidate.port}) → ${row.db} · ${Date.now() - started}ms`,
    );
    console.log(`  motor: ${String(row.version).split(",")[0]}`);
    working = candidate;
  } catch (error) {
    const message = String(error.message)
      .replace(/:\/\/([^:/@]+):[^@]*@/g, "://$1:[REDACTED]@")
      .replaceAll(parsed.password, "[PASSWORD]");
    console.log(`✗ ${candidate.label} (${candidate.host}:${candidate.port}) → ${message}`);
  } finally {
    await sql.end({ timeout: 3 }).catch(() => {});
  }

  if (working) break;
}

if (working) {
  const envPath = ".env.local";
  const current = readFileSync(envPath, "utf8");
  const line = current.split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
  if (line) {
    const value = line.slice("DATABASE_URL=".length);
    const rebuilt = `${parsed.protocol}//${parsed.username}:${parsed.password}@${working.host}:${working.port}${parsed.pathname}`;
    writeFileSync(envPath, current.replace(line, `DATABASE_URL=${rebuilt}`));
    console.log("\n.env.local actualizado con el host correcto.");
  }
} else {
  console.log("\nNingún candidato respondió. La región del proyecto no es us-east-2 o el proyecto está pausado.");
  process.exitCode = 1;
}
