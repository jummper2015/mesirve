import {
  Bell,
  Coins,
  Globe2,
  Heart,
  LayoutGrid,
  Lock,
  LogOut,
  Megaphone,
  Receipt,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import NextLink from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import {
  signInCustomer,
  signInWithGoogle,
  signOutCustomer,
  updateCustomerProfile,
} from "@/app/actions/customer-auth";
import {
  AuthField,
  AuthShell,
  authInputClass,
} from "@/components/auth/auth-shell";
import { FavoritesSync } from "@/components/catalog/favorites-sync";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCustomerUser } from "@/lib/auth";
import { authErrorKey, safeNextPath } from "@/lib/auth-redirect";
import {
  getPointsBalance,
  getUnreadNotificationCount,
} from "@/lib/loyalty-server";
import { localePath } from "@/lib/site";
import { cn } from "@/lib/utils";
import { storeWhatsAppNumber, whatsappUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "auth" });
  return {
    title: `${t("accountTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{
  error?: string;
  ok?: string;
  next?: string;
}>;

function initials(name: string | null, email: string) {
  const source = name?.trim() || email;
  return source
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("auth");
  const next = safeNextPath(params.next, "/cuenta");
  const user = await getCustomerUser();
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

  if (user) {
    if (params.next && next !== "/cuenta") {
      redirect(localePath(locale, next));
    }

    const displayName = user.profile.fullName || user.profile.email;
    const message =
      params.ok === "profile"
        ? t("saved")
        : params.ok === "password"
          ? t("passwordUpdated")
          : null;
    const [pointsBalance, unreadNotifications] = await Promise.all([
      getPointsBalance(user.userId),
      getUnreadNotificationCount(user.userId),
    ]);

    return (
      <main className="mx-auto w-full max-w-[900px] px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
        <FavoritesSync />

        <div className="flex flex-wrap items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-full bg-brand-soft font-display text-[18px] font-semibold text-brand">
            {initials(user.profile.fullName, user.profile.email)}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {t("eyebrow")}
            </p>
            <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
              {displayName}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 truncate text-[13px] text-muted">
              {user.profile.email}
              {user.profile.isManager ? (
                <span className="rounded-full bg-leaf/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-leaf">
                  {t("managerBadge")}
                </span>
              ) : null}
            </p>
          </div>
          <form action={signOutCustomer} className="ml-auto">
            <input type="hidden" name="locale" value={locale} />
            <button
              type="submit"
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              <LogOut className="size-4" strokeWidth={1.8} />
              {t("logout")}
            </button>
          </form>
        </div>

        {user.profile.isAdmin ? (
          <NextLink
            href="/admin/pedidos"
            className="mt-6 flex items-center gap-3 rounded-card border border-brand/25 bg-brand-soft/60 px-4 py-3.5 transition-colors hover:border-brand/50 hover:bg-brand-soft"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-brand">
              <ShieldCheck className="size-5" strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold text-ink">
                {t("adminPanel")}
              </span>
              <span className="mt-0.5 block text-[12px] leading-relaxed text-muted">
                {t("adminPanelBody")}
              </span>
            </span>
            <span className="shrink-0 text-[12px] font-semibold text-brand">
              {t("adminPanelCta")}
            </span>
          </NextLink>
        ) : null}

        {message ? (
          <p className="mt-5 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] text-leaf">
            {message}
          </p>
        ) : null}

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            {
              href: "/cuenta/puntos",
              title: t("pointsCard"),
              body: t("pointsCardBody", { points: pointsBalance }),
              Icon: Coins,
            },
            {
              href: "/cuenta/notificaciones",
              title: t("notificationsCard"),
              body:
                unreadNotifications > 0
                  ? t("notificationsCardUnread", {
                      count: unreadNotifications,
                    })
                  : t("notificationsCardBody"),
              Icon: Bell,
            },
            ...(user.profile.isManager
              ? [
                  {
                    href: "/cuenta/campanas",
                    title: t("campaignsCard"),
                    body: t("campaignsCardBody"),
                    Icon: Megaphone,
                  },
                ]
              : []),
            {
              href: "/pedidos",
              title: t("orders"),
              body: t("ordersBody"),
              Icon: Receipt,
            },
            {
              href: "/favoritos",
              title: t("favorites"),
              body: t("favoritesBody"),
              Icon: Heart,
            },
            {
              href: "/catalogo",
              title: t("catalog"),
              body: t("catalogBody"),
              Icon: LayoutGrid,
            },
          ].map(({ href, title, body, Icon }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-card border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-ink/15 hover:shadow-soft"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon className="size-5" strokeWidth={1.8} />
              </span>
              <p className="mt-4 text-[15px] font-semibold text-ink">{title}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                {body}
              </p>
            </Link>
          ))}
        </div>

        <section className="mt-8 rounded-card border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-cream text-ink">
              <UserRound className="size-4" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="font-display text-[21px] font-semibold tracking-tight text-ink">
                {t("profile")}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                {t("profileHint")}
              </p>
            </div>
          </div>

          <form
            action={updateCustomerProfile}
            className="mt-5 grid gap-4 sm:grid-cols-2"
          >
            <input type="hidden" name="locale" value={locale} />
            <AuthField label={t("fullName")}>
              <input
                name="fullName"
                defaultValue={user.profile.fullName ?? ""}
                maxLength={120}
                autoComplete="name"
                className={authInputClass}
              />
            </AuthField>
            <AuthField label={t("phone")}>
              <input
                name="phone"
                defaultValue={user.profile.phone ?? ""}
                maxLength={40}
                autoComplete="tel"
                className={authInputClass}
              />
            </AuthField>
            <AuthField label={t("country")}>
              <input
                name="countryCode"
                defaultValue={user.profile.countryCode ?? ""}
                maxLength={2}
                placeholder="ES"
                autoComplete="country"
                className={authInputClass}
              />
            </AuthField>
            <div className="flex items-end">
              <button
                type="submit"
                className={cn(buttonStyles({ size: "md" }), "w-full sm:w-auto")}
              >
                {t("save")}
              </button>
            </div>
          </form>
        </section>
      </main>
    );
  }

  const error = params.error ? t(`errors.${authErrorKey(params.error)}`) : null;

  return (
    <AuthShell
      title={t("loginTitle")}
      subtitle={t("loginSubtitle")}
      footer={
        <p className="text-[12.5px] text-muted">
          {t("noAccount")}{" "}
          <Link
            href={`/cuenta/registro?next=${encodeURIComponent(next)}`}
            className="font-semibold text-brand hover:underline"
          >
            {t("createOne")}
          </Link>
        </p>
      }
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
          {error}
        </p>
      ) : null}

      <form action={signInCustomer} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next} />
        <AuthField label={t("email")}>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="tu@email.com"
            className={authInputClass}
          />
        </AuthField>
        <AuthField label={t("password")}>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            className={authInputClass}
          />
        </AuthField>
        <div className="flex justify-end">
          <a
            href={whatsappUrl(storeWhatsAppNumber(), [
              "Hola, necesito ayuda para recuperar mi contraseña de MESIRVE.",
            ])}
            target="_blank"
            rel="noreferrer"
            className="text-[12px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
          >
            {t("forgotWhatsapp")}
          </a>
        </div>
        <button
          type="submit"
          className={cn(buttonStyles({ size: "lg" }), "w-full")}
        >
          <Lock className="size-4" strokeWidth={2} />
          {t("login")}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-muted">
        <span className="h-px flex-1 bg-line" />
        {t("or")}
        <span className="h-px flex-1 bg-line" />
      </div>

      {googleEnabled ? (
        <form action={signInWithGoogle}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="next" value={next} />
          <button
            type="submit"
            className={cn(
              buttonStyles({ variant: "outline", size: "lg" }),
              "w-full",
            )}
          >
            <Globe2 className="size-4" strokeWidth={1.9} />
            {t("google")}
          </button>
        </form>
      ) : (
        <button
          type="button"
          disabled
          title={t("googleSoon")}
          className={cn(
            buttonStyles({ variant: "outline", size: "lg" }),
            "w-full cursor-not-allowed opacity-60",
          )}
        >
          <Globe2 className="size-4" strokeWidth={1.9} />
          {t("googleSoon")}
        </button>
      )}

      <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">
        {t("terms")}{" "}
        <Link href="/terminos" className="underline hover:text-ink">
          {t("termsLink")}
        </Link>{" "}
        {t("and")}{" "}
        <Link href="/privacidad" className="underline hover:text-ink">
          {t("privacyLink")}
        </Link>
        .
      </p>
    </AuthShell>
  );
}
