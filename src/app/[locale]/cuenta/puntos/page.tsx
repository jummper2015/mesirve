import { ArrowRight, Coins, Gift, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { requestRedemption } from "@/app/actions/loyalty-actions";
import { CopyLink } from "@/components/loyalty/copy-link";
import { buttonStyles } from "@/components/ui/button";
import { db } from "@/db";
import {
  orders,
  pointsLedger,
  pointsRedemptions,
  referrals,
} from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { requireCustomer } from "@/lib/auth";
import {
  MIN_REDEEM_POINTS,
  POINTS_PER_USD_REDEEM,
} from "@/lib/loyalty";
import { ensureReferralCode, getPointsBalance } from "@/lib/loyalty-server";
import { getSiteUrl, localePath } from "@/lib/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "loyalty" });
  return {
    title: `${t("pointsTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{ ok?: string; error?: string; manager?: string }>;

function usd(cents: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "es" ? "es-ES" : "en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export default async function PointsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("loyalty");
  const customer = await requireCustomer("/cuenta/puntos");
  const code = await ensureReferralCode(customer.userId);

  const [balance, ledger, referralRows, redemptionRows] = await Promise.all([
    getPointsBalance(customer.userId),
    db
      .select({
        id: pointsLedger.id,
        delta: pointsLedger.delta,
        reason: pointsLedger.reason,
        createdAt: pointsLedger.createdAt,
        orderCode: orders.code,
      })
      .from(pointsLedger)
      .leftJoin(orders, eq(orders.id, pointsLedger.orderId))
      .where(eq(pointsLedger.profileId, customer.userId))
      .orderBy(desc(pointsLedger.createdAt))
      .limit(30),
    db
      .select({
        id: referrals.id,
        status: referrals.status,
        createdAt: referrals.createdAt,
      })
      .from(referrals)
      .where(eq(referrals.referrerId, customer.userId))
      .orderBy(desc(referrals.createdAt))
      .limit(30),
    db
      .select({
        id: pointsRedemptions.id,
        points: pointsRedemptions.points,
        status: pointsRedemptions.status,
        method: pointsRedemptions.method,
        note: pointsRedemptions.note,
        adminNote: pointsRedemptions.adminNote,
        createdAt: pointsRedemptions.createdAt,
      })
      .from(pointsRedemptions)
      .where(eq(pointsRedemptions.profileId, customer.userId))
      .orderBy(desc(pointsRedemptions.createdAt))
      .limit(20),
  ]);

  const referralLink = `${getSiteUrl()}${localePath(locale, "/cuenta/registro")}?ref=${encodeURIComponent(code)}`;
  const rewarded = referralRows.filter((row) => row.status === "rewarded").length;
  const dateFormat = new Intl.DateTimeFormat(
    locale === "es" ? "es-ES" : "en-US",
    { dateStyle: "medium", timeZone: "America/Havana" },
  );

  return (
    <main className="mx-auto w-full max-w-[900px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            {t("pointsEyebrow")}
          </p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-tight text-ink sm:text-4xl">
            {t("pointsTitle")}
          </h1>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted">
            {t("pointsSubtitle")}
          </p>
        </div>
        <Link
          href={customer.profile.isManager ? "/cuenta/campanas" : "/catalogo"}
          className={cn(buttonStyles({ variant: "outline", size: "sm" }))}
        >
          {customer.profile.isManager ? t("campaignsCta") : t("catalogCta")}
        </Link>
      </div>

      {params.manager === "checkout" ? (
        <p className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
          {t("managerCheckoutNotice")}
        </p>
      ) : null}
      {params.ok === "requested" ? (
        <p className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
          {t("redeemRequested")}
        </p>
      ) : null}
      {params.error ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand"
        >
          {t(params.error === "balance" ? "redeemBalanceError" : "redeemMinError")}
        </p>
      ) : null}

      <section className="mt-7 grid gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-line bg-surface p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Coins className="size-5" strokeWidth={1.8} />
          </span>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("pointsBalance")}
          </p>
          <p className="mt-1 font-display text-[30px] font-semibold tabular-nums text-ink">
            {balance}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            {t("pointsValue", { value: usd(balance, locale) })}
          </p>
        </div>
        <div className="rounded-card border border-line bg-surface p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-leaf/10 text-leaf">
            <UsersRound className="size-5" strokeWidth={1.8} />
          </span>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("referralCount")}
          </p>
          <p className="mt-1 font-display text-[30px] font-semibold tabular-nums text-ink">
            {referralRows.length}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            {t("referralRewarded", { count: rewarded })}
          </p>
        </div>
        <div className="rounded-card border border-line bg-surface p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-cream text-ink">
            <Gift className="size-5" strokeWidth={1.8} />
          </span>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("redeemRate")}
          </p>
          <p className="mt-1 font-display text-[22px] font-semibold text-ink">
            {t("redeemRateValue", { points: POINTS_PER_USD_REDEEM })}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            {t("redeemRateHint")}
          </p>
        </div>
      </section>

      {customer.profile.isManager ? (
        <p className="mt-4 rounded-card border border-brand/25 bg-brand-soft/50 px-4 py-3 text-[12.5px] leading-relaxed text-ink">
          {t("managerNotice")}
        </p>
      ) : (
        <p className="mt-4 rounded-card border border-line bg-surface px-4 py-3 text-[12.5px] leading-relaxed text-muted">
          {t("customerRedeemHint")}
        </p>
      )}

      <section className="mt-8 rounded-card border border-line bg-surface p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand">
            <UsersRound className="size-4" strokeWidth={1.8} />
          </span>
          <div>
            <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
              {t("referralTitle")}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              {t("referralSubtitle")}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            readOnly
            value={referralLink}
            aria-label={t("referralLink")}
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-cream/40 px-3 font-mono text-[11.5px] text-ink"
          />
          <CopyLink
            value={referralLink}
            label={t("referralCopy")}
            copiedLabel={t("referralCopied")}
          />
        </div>
        {referralRows.length === 0 ? (
          <p className="mt-3 text-[11.5px] text-muted">{t("referralNone")}</p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {referralRows.slice(0, 6).map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-cream/50 px-3 py-2 text-[11.5px]"
              >
                <span className="text-muted">
                  {dateFormat.format(row.createdAt)}
                </span>
                <span className="font-medium text-ink">
                  {t(`referralStatus.${row.status}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {customer.profile.isManager ? (
        <section className="mt-8 rounded-card border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-leaf/10 text-leaf">
              <Gift className="size-4" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
                {t("redeemTitle")}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                {t("redeemSubtitle", { min: MIN_REDEEM_POINTS })}
              </p>
            </div>
          </div>

          <form action={requestRedemption} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="locale" value={locale} />
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {t("redeemPoints")}
              </span>
              <input
                name="points"
                type="number"
                min={MIN_REDEEM_POINTS}
                max={balance}
                step={1}
                required
                defaultValue={Math.min(balance, MIN_REDEEM_POINTS)}
                className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none focus:border-brand/60 focus:bg-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {t("redeemMethod")}
              </span>
              <input
                name="method"
                maxLength={80}
                placeholder={t("redeemMethodPh")}
                className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none placeholder:text-muted/60 focus:border-brand/60 focus:bg-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {t("redeemNote")}
              </span>
              <input
                name="note"
                maxLength={500}
                placeholder={t("redeemNotePh")}
                className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none placeholder:text-muted/60 focus:border-brand/60 focus:bg-surface"
              />
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={balance < MIN_REDEEM_POINTS}
                className={cn(
                  buttonStyles({ size: "md" }),
                  "gap-2 disabled:cursor-not-allowed disabled:opacity-50",
                )}
              >
                {t("redeemSubmit")}
                <ArrowRight className="size-4" strokeWidth={2} />
              </button>
            </div>
          </form>

          {redemptionRows.length > 0 ? (
            <ul className="mt-5 space-y-2 border-t border-line pt-4">
              {redemptionRows.map((row) => (
                <li
                  key={row.id}
                  className="rounded-lg bg-cream/50 px-3 py-2 text-[11.5px]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-ink">
                      {row.points} · {dateFormat.format(row.createdAt)}
                    </span>
                    <span className="font-medium uppercase tracking-wider text-muted">
                      {t(`redeemStatus.${row.status}`)}
                    </span>
                  </div>
                  {row.adminNote ? (
                    <p className="mt-1 text-muted">{row.adminNote}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">
          {t("pointsHistory")}
        </h2>
        {ledger.length === 0 ? (
          <p className="mt-3 rounded-card border border-dashed border-line bg-surface px-5 py-8 text-center text-[13px] text-muted">
            {t("pointsHistoryEmpty")}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {ledger.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-ink">
                    {t(`reasons.${row.reason}`)}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {dateFormat.format(row.createdAt)}
                    {row.orderCode ? ` · ${row.orderCode}` : ""}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 font-mono text-[12.5px] font-semibold tabular-nums",
                    row.delta >= 0 ? "text-leaf" : "text-brand",
                  )}
                >
                  {row.delta >= 0 ? "+" : ""}
                  {row.delta}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
