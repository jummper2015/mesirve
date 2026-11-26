import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Comprobación mínima para uptime monitors y para el smoke test de despliegue.
 * No devuelve credenciales ni el error original.
 */
export async function GET() {
  const startedAt = Date.now();

  try {
    await db.execute(sql`select 1`);
    return NextResponse.json(
      {
        ok: true,
        database: "up",
        latencyMs: Date.now() - startedAt,
        commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("[health] base de datos no disponible", error);
    return NextResponse.json(
      {
        ok: false,
        database: "down",
        latencyMs: Date.now() - startedAt,
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  }
}
