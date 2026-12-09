import { Bell, CheckCheck } from "lucide-react";
import type { Metadata } from "next";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { markNotificationsRead } from "@/app/actions/loyalty-actions";
import { buttonStyles } from "@/components/ui/button";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { requireCustomer } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "loyalty" });
  return {
    title: `${t("notificationsTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

export default async function NotificationsPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("loyalty");
  const customer = await requireCustomer("/cuenta/notificaciones");

  const [rows, unreadRow] = await Promise.all([
    db
      .select({
        id: notifications.id,
        title: locale === "en" ? notifications.titleEn : notifications.titleEs,
        body: locale === "en" ? notifications.bodyEn : notifications.bodyEs,
        href: notifications.href,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(eq(notifications.profileId, customer.userId))
      .orderBy(desc(notifications.createdAt))
      .limit(60),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.profileId, customer.userId),
          isNull(notifications.readAt),
        ),
      ),
  ]);

  const unread = Number(unreadRow[0]?.count ?? 0);
  const dateFormat = new Intl.DateTimeFormat(
    locale === "es" ? "es-ES" : "en-US",
    { dateStyle: "medium", timeStyle: "short", timeZone: "America/Havana" },
  );

  return (
    <main className="mx-auto w-full max-w-[820px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            {t("pointsEyebrow")}
          </p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink sm:text-4xl">
            {t("notificationsTitle")}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            {t("notificationsSubtitle")}
          </p>
        </div>
        {unread > 0 ? (
          <form action={markNotificationsRead}>
            <button
              type="submit"
              className={cn(buttonStyles({ variant: "outline", size: "sm" }), "gap-2")}
            >
              <CheckCheck className="size-4" strokeWidth={2} />
              {t("notificationsReadAll")}
            </button>
          </form>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <p className="mt-8 rounded-card border border-dashed border-line bg-surface px-5 py-12 text-center text-[13px] text-muted">
          {t("notificationsEmpty")}
        </p>
      ) : (
        <ul className="mt-7 space-y-2">
          {rows.map((row) => {
            const content = (
              <>
                <span
                  className={cn(
                    "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full",
                    row.readAt
                      ? "bg-cream text-muted"
                      : "bg-brand-soft text-brand",
                  )}
                >
                  <Bell className="size-4" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-ink">
                      {row.title}
                    </span>
                    {!row.readAt ? (
                      <span className="size-1.5 rounded-full bg-brand" />
                    ) : null}
                  </span>
                  {row.body ? (
                    <span className="mt-1 block text-[12px] leading-relaxed text-muted">
                      {row.body}
                    </span>
                  ) : null}
                  <span className="mt-1 block text-[10.5px] text-muted">
                    {dateFormat.format(row.createdAt)}
                  </span>
                </span>
              </>
            );

            return (
              <li key={row.id}>
                {row.href ? (
                  <Link
                    href={row.href}
                    className="flex items-start gap-3 rounded-card border border-line bg-surface p-4 transition-colors hover:border-ink/15 hover:bg-cream/30"
                  >
                    {content}
                  </Link>
                ) : (
                  <div className="flex items-start gap-3 rounded-card border border-line bg-surface p-4">
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
