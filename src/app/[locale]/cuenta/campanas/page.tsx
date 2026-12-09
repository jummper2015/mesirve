import { Megaphone, Plus } from "lucide-react";
import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { createCampaign } from "@/app/actions/campaigns";
import { Field, inputClass, textareaClass } from "@/components/admin/form-fields";
import { buttonStyles } from "@/components/ui/button";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { requireCustomer } from "@/lib/auth";
import { localePath } from "@/lib/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "loyalty" });
  return {
    title: `${t("campaignsTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{ ok?: string; error?: string }>;

export default async function ManagerCampaignsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("loyalty");
  const customer = await requireCustomer("/cuenta/campanas");

  if (!customer.profile.isManager) {
    redirect(localePath(locale, "/cuenta"));
  }

  const rows = await db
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
    })
    .from(campaigns)
    .where(eq(campaigns.managerId, customer.userId))
    .orderBy(desc(campaigns.createdAt))
    .limit(50);

  return (
    <main className="mx-auto w-full max-w-[900px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            {t("managerEyebrow")}
          </p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink sm:text-4xl">
            {t("campaignsTitle")}
          </h1>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted">
            {t("campaignsSubtitle")}
          </p>
        </div>
        <Link
          href="/cuenta/puntos"
          className={cn(buttonStyles({ variant: "outline", size: "sm" }))}
        >
          {t("pointsCta")}
        </Link>
      </div>

      {params.ok === "created" ? (
        <p className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
          {t("campaignCreated")}
        </p>
      ) : null}
      {params.error ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand"
        >
          {t(params.error === "dates" ? "campaignDatesError" : "campaignMissing")}
        </p>
      ) : null}

      <section className="mt-7 rounded-card border border-line bg-surface p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Plus className="size-5" strokeWidth={2} />
          </span>
          <div>
            <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
              {t("campaignNew")}
            </h2>
            <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
              {t("campaignReviewHint")}
            </p>
          </div>
        </div>

        <form action={createCampaign} className="mt-5 grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <Field label={t("campaignName")} htmlFor="title">
            <input
              id="title"
              name="title"
              required
              minLength={3}
              maxLength={140}
              className={inputClass}
            />
          </Field>
          <Field
            label={t("campaignBody")}
            htmlFor="body"
            hint={t("campaignBodyHint")}
          >
            <textarea
              id="body"
              name="body"
              required
              minLength={10}
              maxLength={2000}
              className={textareaClass}
            />
          </Field>
          <Field label={t("campaignLink")} htmlFor="linkUrl">
            <input
              id="linkUrl"
              name="linkUrl"
              maxLength={500}
              placeholder="/catalogo?categoria=combos"
              className={inputClass}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("campaignStarts")} htmlFor="startsOn">
              <input
                id="startsOn"
                name="startsOn"
                type="date"
                className={inputClass}
              />
            </Field>
            <Field label={t("campaignEnds")} htmlFor="endsOn">
              <input
                id="endsOn"
                name="endsOn"
                type="date"
                className={inputClass}
              />
            </Field>
          </div>
          <div>
            <button
              type="submit"
              className={cn(buttonStyles({ size: "md" }), "gap-2")}
            >
              <Megaphone className="size-4" strokeWidth={2} />
              {t("campaignSubmit")}
            </button>
          </div>
        </form>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">
          {t("campaignHistory")}
        </h2>
        {rows.length === 0 ? (
          <p className="mt-3 rounded-card border border-dashed border-line bg-surface px-5 py-8 text-center text-[13px] text-muted">
            {t("campaignEmpty")}
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {rows.map((row) => (
              <article
                key={row.id}
                className="rounded-card border border-line bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-[14.5px] font-semibold text-ink">
                    {row.title}
                  </h3>
                  <span className="rounded-full bg-cream px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                    {t(`campaignStatus.${row.status}`)}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed text-muted">
                  {row.body}
                </p>
                {row.linkUrl ? (
                  <p className="mt-2 truncate font-mono text-[11px] text-brand">
                    {row.linkUrl}
                  </p>
                ) : null}
                {row.adminNote ? (
                  <p className="mt-2 rounded-lg bg-cream px-3 py-2 text-[11.5px] leading-relaxed text-ink">
                    {t("campaignAdminNote")}: {row.adminNote}
                  </p>
                ) : null}
                <p className="mt-2 text-[10.5px] text-muted">
                  {new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-US", {
                    dateStyle: "medium",
                    timeZone: "America/Havana",
                  }).format(row.createdAt)}
                  {row.startsOn || row.endsOn
                    ? ` · ${row.startsOn ?? "…"} → ${row.endsOn ?? "…"}`
                    : ""}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
