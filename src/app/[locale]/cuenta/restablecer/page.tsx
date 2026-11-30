import { KeyRound } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { updateCustomerPassword } from "@/app/actions/customer-auth";
import {
  AuthField,
  AuthShell,
  authInputClass,
} from "@/components/auth/auth-shell";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCustomerUser } from "@/lib/auth";
import { authErrorKey } from "@/lib/auth-redirect";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "auth" });
  return {
    title: `${t("newPassword")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{ error?: string }>;

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("auth");
  const user = await getCustomerUser();

  if (!user) {
    return (
      <AuthShell
        title={t("recoverTitle")}
        subtitle={t("resetExpired")}
        footer={
          <p className="text-[12.5px] text-muted">
            <Link
              href="/cuenta/recuperar"
              className="font-semibold text-brand hover:underline"
            >
              {t("resetExpiredCta")}
            </Link>
          </p>
        }
      >
        <Link
          href="/cuenta"
          className={cn(buttonStyles({ size: "lg" }), "w-full")}
        >
          {t("backToLogin")}
        </Link>
      </AuthShell>
    );
  }

  const error = params.error ? t(`errors.${authErrorKey(params.error)}`) : null;

  return (
    <AuthShell
      title={t("newPassword")}
      subtitle={user.profile.email}
      footer={
        <p className="text-[12.5px] text-muted">
          <Link
            href="/cuenta"
            className="font-semibold text-brand hover:underline"
          >
            {t("backToLogin")}
          </Link>
        </p>
      }
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
          {error}
        </p>
      ) : null}

      <form action={updateCustomerPassword} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <AuthField label={t("newPassword")}>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            className={authInputClass}
          />
        </AuthField>
        <AuthField label={t("confirmPassword")}>
          <input
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="••••••••"
            className={authInputClass}
          />
        </AuthField>
        <button
          type="submit"
          className={cn(buttonStyles({ size: "lg" }), "w-full")}
        >
          <KeyRound className="size-4" strokeWidth={2} />
          {t("updatePassword")}
        </button>
      </form>
    </AuthShell>
  );
}
