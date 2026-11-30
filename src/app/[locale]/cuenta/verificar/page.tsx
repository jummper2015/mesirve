import { MailCheck, RotateCw } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import {
  resendCustomerCode,
  verifyCustomerCode,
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

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "auth" });
  return {
    title: `${t("verifyTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{
  email?: string;
  error?: string;
  next?: string;
  sent?: string;
}>;

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("auth");
  const next = safeNextPath(params.next, "/cuenta");
  const email = params.email?.trim().toLowerCase() ?? "";
  const user = await getCustomerUser();

  if (user) redirect(localePath(locale, next));

  const error = params.error ? t(`errors.${authErrorKey(params.error)}`) : null;
  const sent = params.sent === "1";

  return (
    <AuthShell
      title={t("verifyTitle")}
      subtitle={
        email ? t("verifySubtitle", { email }) : t("verifySubtitleGeneric")
      }
      footer={
        <p className="text-[12.5px] text-muted">
          {t("changeEmail")}{" "}
          <Link
            href={`/cuenta/registro?next=${encodeURIComponent(next)}`}
            className="font-semibold text-brand hover:underline"
          >
            {t("register")}
          </Link>
        </p>
      }
    >
      {sent ? (
        <p className="mb-4 flex items-start gap-2 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf">
          <MailCheck className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} />
          {t("verifySent")}
        </p>
      ) : null}

      {error ? (
        <p className="mb-4 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
          {error}
        </p>
      ) : null}

      <form action={verifyCustomerCode} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <AuthField label={t("code")}>
          <input
            name="token"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoComplete="one-time-code"
            placeholder="000000"
            className={cn(
              authInputClass,
              "text-center text-[22px] font-semibold tracking-[0.35em]",
            )}
          />
        </AuthField>
        <button
          type="submit"
          className={cn(buttonStyles({ size: "lg" }), "w-full")}
        >
          <MailCheck className="size-4" strokeWidth={2} />
          {t("verify")}
        </button>
      </form>

      <form action={resendCustomerCode} className="mt-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <button
          type="submit"
          className={cn(
            buttonStyles({ variant: "ghost", size: "md" }),
            "w-full",
          )}
        >
          <RotateCw className="size-4" strokeWidth={1.9} />
          {t("resend")}
        </button>
      </form>
    </AuthShell>
  );
}
