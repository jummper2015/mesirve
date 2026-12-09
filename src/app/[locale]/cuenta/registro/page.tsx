import { Globe2, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import {
  signInWithGoogle,
  signUpCustomer,
} from "@/app/actions/customer-auth";
import {
  AuthField,
  AuthShell,
  authInputClass,
} from "@/components/auth/auth-shell";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCustomerUser } from "@/lib/auth";
import { authErrorKey, safeNextPath } from "@/lib/auth-redirect";
import { localePath } from "@/lib/site";
import { cn } from "@/lib/utils";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "auth" });
  return {
    title: `${t("registerTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{ error?: string; next?: string; ref?: string }>;

export default async function RegisterPage({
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

  if (user) redirect(localePath(locale, next));

  const error = params.error ? t(`errors.${authErrorKey(params.error)}`) : null;

  return (
    <AuthShell
      title={t("registerTitle")}
      subtitle={t("registerSubtitle")}
      footer={
        <p className="text-[12.5px] text-muted">
          {t("hasAccount")}{" "}
          <Link
            href={`/cuenta?next=${encodeURIComponent(next)}`}
            className="font-semibold text-brand hover:underline"
          >
            {t("signIn")}
          </Link>
        </p>
      }
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
          {error}
        </p>
      ) : null}

      <form action={signUpCustomer} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next} />
        {params.ref ? (
          <input type="hidden" name="ref" value={params.ref.toUpperCase()} />
        ) : null}
        <AuthField label={t("fullName")}>
          <input
            name="fullName"
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            placeholder="María Pérez"
            className={authInputClass}
          />
        </AuthField>
        <AuthField label={t("email")}>
          <input
            name="email"
            type="email"
            required
            maxLength={160}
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
            minLength={8}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            className={authInputClass}
          />
        </AuthField>
        <button
          type="submit"
          className={cn(buttonStyles({ size: "lg" }), "w-full")}
        >
          <UserPlus className="size-4" strokeWidth={2} />
          {t("register")}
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
