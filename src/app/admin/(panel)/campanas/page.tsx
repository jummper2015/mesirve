import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { reviewCampaign } from "@/app/actions/admin-campaigns";
import { buttonStyles } from "@/components/ui/button";
import { db } from "@/db";
import { campaigns, profiles } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Campañas" };

const OK_MESSAGES: Record<string, string> = {
  approved: "Campaña aprobada.",
  rejected: "Campaña rechazada.",
  paused: "Campaña pausada.",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  pending: "Pendiente",
  approved: "Aprobada",
  rejected: "Rechazada",
  paused: "Pausada",
};

export default async function AdminCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const [rows, { ok, error }] = await Promise.all([
    db
      .select({
        id: campaigns.id,
        title: campaigns.title,
        body: campaigns.body,
        linkUrl: campaigns.linkUrl,
        status: campaigns.status,
        adminNote: campaigns.adminNote,
        startsOn: campaigns.startsOn,
        endsOn: campaigns.endsOn,
        createdAt: campaigns.createdAt,
        managerEmail: profiles.email,
        managerName: profiles.fullName,
      })
      .from(campaigns)
      .innerJoin(profiles, eq(profiles.id, campaigns.managerId))
      .orderBy(desc(campaigns.createdAt))
      .limit(100),
    searchParams,
  ]);

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
        Marketing
      </p>
      <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink">
        Campañas de gestores
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Revisa el texto, el enlace y las fechas antes de aprobar. Una campaña
        aprobada queda disponible para el gestor; puedes pausarla o rechazarla
        con una nota.
      </p>

      {error ? (
        <p role="alert" className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand">
          No pudimos actualizar la campaña. Inténtalo de nuevo.
        </p>
      ) : null}
      {ok && OK_MESSAGES[ok] ? (
        <p role="status" className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
          {OK_MESSAGES[ok]}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-surface px-5 py-12 text-center">
          <p className="font-display text-[22px] font-semibold text-ink">
            Todavía no hay campañas
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
            Cuando un gestor envíe una propuesta, aparecerá aquí para revisión.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {rows.map((row) => (
            <article key={row.id} className="rounded-card border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">
                      {row.title}
                    </h2>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider",
                        row.status === "approved"
                          ? "bg-leaf/10 text-leaf"
                          : row.status === "rejected"
                            ? "bg-brand-soft text-brand"
                            : row.status === "pending"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-cream text-muted",
                      )}
                    >
                      {STATUS_LABEL[row.status] ?? row.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-muted">
                    {row.managerName ?? row.managerEmail} · {row.managerEmail}
                  </p>
                </div>
                <p className="font-mono text-[10.5px] text-muted">
                  {row.startsOn ?? "…"} → {row.endsOn ?? "…"}
                </p>
              </div>

              <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-ink/85">
                {row.body}
              </p>
              {row.linkUrl ? (
                <p className="mt-2 truncate font-mono text-[11px] text-brand">
                  {row.linkUrl}
                </p>
              ) : null}
              {row.adminNote ? (
                <p className="mt-2 rounded-lg bg-cream px-3 py-2 text-[11.5px] text-muted">
                  Nota: {row.adminNote}
                </p>
              ) : null}

              <form action={reviewCampaign} className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-end">
                <input type="hidden" name="campaignId" value={row.id} />
                <label className="flex flex-1 flex-col gap-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                    Nota para el gestor
                  </span>
                  <input
                    name="adminNote"
                    maxLength={500}
                    defaultValue={row.adminNote ?? ""}
                    placeholder="Motivo o indicación"
                    className="h-10 rounded-xl border border-line bg-cream/40 px-3 text-[12.5px] text-ink outline-none focus:border-brand/60 focus:bg-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                    Decisión
                  </span>
                  <select
                    name="status"
                    defaultValue={
                      row.status === "approved" || row.status === "rejected" || row.status === "paused"
                        ? row.status
                        : "approved"
                    }
                    className="h-10 rounded-xl border border-line bg-cream/40 px-3 text-[12.5px] text-ink outline-none focus:border-brand/60 focus:bg-surface"
                  >
                    <option value="approved">Aprobar</option>
                    <option value="paused">Pausar</option>
                    <option value="rejected">Rechazar</option>
                  </select>
                </label>
                <button
                  type="submit"
                  className={cn(buttonStyles({ size: "sm" }), "h-10 shrink-0")}
                >
                  Guardar
                </button>
              </form>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
