import { ArrowRight, Banknote, Coins, Gift, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import {
  requestManagerPayout,
  requestRedemption,
  requestWelcomeBonus,
} from "@/app/actions/loyalty-actions";
import { CopyLink } from "@/components/loyalty/copy-link";
import { buttonStyles } from "@/components/ui/button";
import { db } from "@/db";
import {
  managerLedger,
  managerPayouts,
  orders,
  pointsLedger,
  pointsRedemptions,
  profiles,
  referrals,
} from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { requireCustomer } from "@/lib/auth";
import {
  MIN_REDEEM_POINTS,
  POINTS_PER_USD_REDEEM,
  WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS,
  WELCOME_BONUS_USD_CENTS,
} from "@/lib/loyalty";
import {
  ensureReferralCode,
  getManagerBalance,
  getPointsBalance,
  getWelcomeBonusState,
} from "@/lib/loyalty-server";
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

function cup(amount: number, locale: Locale) {
  return `${new Intl.NumberFormat(locale === "es" ? "es-CU" : "en-US").format(
    amount,
  )} CUP`;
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
  const isManager = customer.profile.isManager;

  const [
    balance,
    managerBalance,
    ledger,
    referralRows,
    redemptionRows,
    welcomeState,
    managerLedgerRows,
    managerPayoutRows,
    managerReferralRows,
  ] = await Promise.all([
    getPointsBalance(customer.userId),
    isManager ? getManagerBalance(customer.userId) : Promise.resolve(0),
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
    isManager
      ? Promise.resolve(null)
      : getWelcomeBonusState(customer.userId),
    isManager
      ? db
          .select({
            id: managerLedger.id,
            delta: managerLedger.delta,
            reason: managerLedger.reason,
            note: managerLedger.note,
            createdAt: managerLedger.createdAt,
            orderCode: orders.code,
          })
          .from(managerLedger)
          .leftJoin(orders, eq(orders.id, managerLedger.orderId))
          .where(eq(managerLedger.managerId, customer.userId))
          .orderBy(desc(managerLedger.createdAt))
          .limit(30)
      : Promise.resolve([]),
    isManager
      ? db
          .select({
            id: managerPayouts.id,
            amountCup: managerPayouts.amountCup,
            status: managerPayouts.status,
            method: managerPayouts.method,
            note: managerPayouts.note,
            adminNote: managerPayouts.adminNote,
            createdAt: managerPayouts.createdAt,
          })
          .from(managerPayouts)
          .where(eq(managerPayouts.managerId, customer.userId))
          .orderBy(desc(managerPayouts.createdAt))
          .limit(20)
      : Promise.resolve([]),
    isManager
      ? db
          .select({
            id: referrals.id,
            status: referrals.status,
            createdAt: referrals.createdAt,
            refereeName: profiles.fullName,
            refereeEmail: profiles.email,
            paidOrders: sql<number>`(
              select count(*) from ${orders} o
              where o.profile_id = ${referrals.refereeId}
                and o.status in ('paid','preparing','on_the_way','delivered')
            )::int`,
            spentUsdCents: sql<number>`(
              select coalesce(sum(o.total_usd_cents), 0) from ${orders} o
              where o.profile_id = ${referrals.refereeId}
                and o.status in ('paid','preparing','on_the_way','delivered')
            )::int`,
            commissionCup: sql<number>`(
              select coalesce(sum(ml.delta), 0)
              from ${managerLedger} ml
              join ${orders} o on o.id = ml.order_id
              where ml.manager_id = ${customer.userId}
                and ml.reason = 'commission'
                and o.profile_id = ${referrals.refereeId}
            )::int`,
            lastOrderAt: sql<Date | null>`(
              select max(o.created_at) from ${orders} o
              where o.profile_id = ${referrals.refereeId}
                and o.status in ('paid','preparing','on_the_way','delivered')
            )`,
          })
          .from(referrals)
          .innerJoin(profiles, eq(profiles.id, referrals.refereeId))
          .where(eq(referrals.referrerId, customer.userId))
          .orderBy(desc(referrals.createdAt))
          .limit(50)
      : Promise.resolve([]),
  ]);

  const referralLink = `${getSiteUrl()}${localePath(locale, "/cuenta/registro")}?ref=${encodeURIComponent(code)}`;
  const rewarded = referralRows.filter((row) => row.status === "rewarded").length;
  const managerBuyers = managerReferralRows.filter(
    (row) => row.paidOrders > 0,
  ).length;
  const managerCommissionCup = managerReferralRows.reduce(
    (sum, row) => sum + row.commissionCup,
    0,
  );
  const dateFormat = new Intl.DateTimeFormat(
    locale === "es" ? "es-ES" : "en-US",
    { dateStyle: "medium", timeZone: "America/Havana" },
  );

  const errorKey =
    params.error === "balance"
      ? "redeemBalanceError"
      : params.error === "points"
        ? "redeemMinError"
        : params.error === "welcome_order"
          ? "welcomeOrderError"
          : params.error === "welcome_exists"
            ? "welcomeExistsError"
            : params.error === "amount"
              ? "payoutAmountError"
              : params.error === "manager_balance"
                ? "payoutBalanceError"
                : params.error === "manager"
                  ? "managerActionError"
                  : null;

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
            {isManager ? t("managerSubtitle") : t("pointsSubtitle")}
          </p>
        </div>
        <Link
          href={isManager ? "/cuenta/campanas" : "/catalogo"}
          className={cn(buttonStyles({ variant: "outline", size: "sm" }))}
        >
          {isManager ? t("campaignsCta") : t("catalogCta")}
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
      {params.ok === "welcome_requested" ? (
        <p className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
          {t("welcomeRequested")}
        </p>
      ) : null}
      {params.ok === "payout_requested" ? (
        <p className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
          {t("payoutRequested")}
        </p>
      ) : null}
      {errorKey ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-brand"
        >
          {t(errorKey)}
        </p>
      ) : null}

      <section className="mt-7 grid gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-line bg-surface p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
            {isManager ? (
              <Banknote className="size-5" strokeWidth={1.8} />
            ) : (
              <Coins className="size-5" strokeWidth={1.8} />
            )}
          </span>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {isManager ? t("managerBalance") : t("pointsBalance")}
          </p>
          <p className="mt-1 font-display text-[30px] font-semibold tabular-nums text-ink">
            {isManager ? cup(managerBalance, locale) : balance}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            {isManager
              ? t("managerBalanceHint")
              : t("pointsValue", { value: usd(balance, locale) })}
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
            {isManager ? t("managerCommission") : t("redeemRate")}
          </p>
          <p className="mt-1 font-display text-[22px] font-semibold text-ink">
            {isManager
              ? t("managerCommissionValue")
              : t("redeemRateValue", { points: POINTS_PER_USD_REDEEM })}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            {isManager ? t("managerCommissionHint") : t("redeemRateHint")}
          </p>
        </div>
      </section>

      {isManager ? (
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
              {isManager ? t("managerReferralSubtitle") : t("referralSubtitle")}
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
        {isManager ? (
          managerReferralRows.length === 0 ? (
            <p className="mt-3 text-[11.5px] text-muted">
              {t("referralNone")}
            </p>
          ) : (
            <>
              <p className="mt-3 text-[11.5px] font-medium text-muted">
                {t("managerReferralEarned", {
                  cup: cup(managerCommissionCup, locale),
                  buyers: managerBuyers,
                  total: managerReferralRows.length,
                })}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      <th className="px-3 py-2">{t("referralName")}</th>
                      <th className="px-3 py-2">
                        {t("referralStatusLabel")}
                      </th>
                      <th className="px-3 py-2 text-right">
                        {t("referralPurchases")}
                      </th>
                      <th className="px-3 py-2 text-right">
                        {t("referralSpent")}
                      </th>
                      <th className="px-3 py-2 text-right">
                        {t("referralCommission")}
                      </th>
                      <th className="px-3 py-2">
                        {t("referralLastPurchase")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {managerReferralRows.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b border-line/70 text-[11.5px] last:border-0"
                      >
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-ink">
                            {row.refereeName ?? row.refereeEmail}
                          </p>
                          <p className="mt-0.5 text-[10px] text-muted">
                            {row.refereeEmail}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-muted">
                          {row.paidOrders > 0
                            ? t("referralStatus.rewarded")
                            : t(`referralStatus.${row.status}`)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                          {row.paidOrders}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                          {usd(row.spentUsdCents, locale)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-leaf">
                          {cup(row.commissionCup, locale)}
                        </td>
                        <td className="px-3 py-2.5 text-muted">
                          {row.lastOrderAt
                            ? dateFormat.format(
                                new Date(String(row.lastOrderAt)),
                              )
                            : t("referralNoPurchases")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : referralRows.length === 0 ? (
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

      {!isManager && welcomeState ? (
        <section className="mt-8 rounded-card border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-leaf/10 text-leaf">
              <Gift className="size-4" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
                {t("welcomeTitle")}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                {t("welcomeBody", {
                  amount: usd(WELCOME_BONUS_USD_CENTS, locale),
                  min: usd(WELCOME_BONUS_MIN_SUBTOTAL_USD_CENTS, locale),
                })}
              </p>
            </div>
          </div>

          {welcomeState.status === "none" && !welcomeState.hasPriorOrder ? (
            <form action={requestWelcomeBonus} className="mt-4">
              <input type="hidden" name="locale" value={locale} />
              <button
                type="submit"
                className={cn(buttonStyles({ size: "md" }), "gap-2")}
              >
                {t("welcomeRequest")}
                <ArrowRight className="size-4" strokeWidth={2} />
              </button>
            </form>
          ) : (
            <div className="mt-4 rounded-xl bg-cream/50 px-3.5 py-3 text-[12px] leading-relaxed text-ink">
              <p className="font-semibold">
                {welcomeState.hasPriorOrder && welcomeState.status === "none"
                  ? t("welcomeOnlyNew")
                  : t(`welcomeStatus.${welcomeState.status}`)}
              </p>
              {welcomeState.status === "approved" && welcomeState.claim?.expiresAt ? (
                <p className="mt-1 text-muted">
                  {t("welcomeExpires", {
                    date: dateFormat.format(welcomeState.claim.expiresAt),
                  })}
                </p>
              ) : null}
              {welcomeState.claim?.adminNote ? (
                <p className="mt-1 text-muted">{welcomeState.claim.adminNote}</p>
              ) : null}
              {welcomeState.hasPriorOrder && welcomeState.status !== "none" ? (
                <p className="mt-1 text-muted">{t("welcomeOnlyNew")}</p>
              ) : null}
            </div>
          )}
        </section>
      ) : null}

      {!isManager ? (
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
      ) : (
        <section className="mt-8 rounded-card border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-leaf/10 text-leaf">
              <Banknote className="size-4" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
                {t("payoutTitle")}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                {t("payoutSubtitle")}
              </p>
            </div>
          </div>

          <form action={requestManagerPayout} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="locale" value={locale} />
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {t("payoutAmount")}
              </span>
              <input
                name="amountCup"
                type="number"
                min={1}
                max={Math.max(1, managerBalance)}
                step={1}
                required
                defaultValue={Math.min(managerBalance, 1)}
                className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none focus:border-brand/60 focus:bg-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {t("payoutMethod")}
              </span>
              <input
                name="method"
                maxLength={80}
                placeholder={t("payoutMethodPh")}
                className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none placeholder:text-muted/60 focus:border-brand/60 focus:bg-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {t("payoutNote")}
              </span>
              <input
                name="note"
                maxLength={500}
                placeholder={t("payoutNotePh")}
                className="h-11 rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none placeholder:text-muted/60 focus:border-brand/60 focus:bg-surface"
              />
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={managerBalance <= 0}
                className={cn(
                  buttonStyles({ size: "md" }),
                  "gap-2 disabled:cursor-not-allowed disabled:opacity-50",
                )}
              >
                {t("payoutSubmit")}
                <ArrowRight className="size-4" strokeWidth={2} />
              </button>
            </div>
          </form>

          {managerPayoutRows.length > 0 ? (
            <ul className="mt-5 space-y-2 border-t border-line pt-4">
              {managerPayoutRows.map((row) => (
                <li
                  key={row.id}
                  className="rounded-lg bg-cream/50 px-3 py-2 text-[11.5px]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-ink">
                      {cup(row.amountCup, locale)} ·{" "}
                      {dateFormat.format(row.createdAt)}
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
      )}

      <section className="mt-8">
        <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">
          {isManager ? t("commissionHistory") : t("pointsHistory")}
        </h2>
        {(isManager ? managerLedgerRows : ledger).length === 0 ? (
          <p className="mt-3 rounded-card border border-dashed border-line bg-surface px-5 py-8 text-center text-[13px] text-muted">
            {isManager ? t("commissionHistoryEmpty") : t("pointsHistoryEmpty")}
          </p>
        ) : isManager ? (
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {managerLedgerRows.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-ink">
                    {t(`managerReasons.${row.reason}`)}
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
                  {cup(row.delta, locale)}
                </span>
              </li>
            ))}
          </ul>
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
