import { Mail, Send } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requestPasswordReset } from "@/app/actions/customer-auth";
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
import { localePath } from "@/lib/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "auth" });
  return {
    title: `${t("recoverTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{ error?: string; sent?: string }>;

export default async function RecoverPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("auth");
  const user = await getCustomerUser();

  if (user) redirect(localePath(locale, "/cuenta"));

  const error = params.error ? t(`errors.${authErrorKey(params.error)}`) : null;
  const sent = params.sent === "1";

  return (
    <AuthShell
      title={t("recoverTitle")}
      subtitle={t("recoverSubtitle")}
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
      {sent ? (
        <p className="mb-4 flex items-start gap-2 rounded-xl bg-leaf/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-leaf">
          <Mail className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} />
          {t("recoverSent")}
        </p>
      ) : null}

      {error ? (
        <p className="mb-4 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
          {error}
        </p>
      ) : null}

      <form action={requestPasswordReset} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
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
        <button
          type="submit"
          className={cn(buttonStyles({ size: "lg" }), "w-full")}
        >
          <Send className="size-4" strokeWidth={2} />
          {t("recover")}
        </button>
      </form>
    </AuthShell>
  );
}
