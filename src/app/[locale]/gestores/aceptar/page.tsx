import { UserCheck } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { acceptManagerInvite } from "@/app/actions/manager-invite";
import {
  AuthField,
  AuthShell,
  authInputClass,
} from "@/components/auth/auth-shell";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { db } from "@/db";
import { managerInvites } from "@/db/schema";
import { eq } from "drizzle-orm";
import { isManagerInviteExpired } from "@/lib/loyalty-server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "loyalty" });
  return {
    title: `${t("inviteTitle")} · MESIRVE`,
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{ token?: string; error?: string }>;

const INVALID = new Set(["invalid", "used", "expired"]);

export default async function ManagerInvitePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("loyalty");
  const token = params.token?.trim() ?? "";

  const [invite] = token
    ? await db
        .select({
          email: managerInvites.email,
          expiresAt: managerInvites.expiresAt,
          usedAt: managerInvites.usedAt,
        })
        .from(managerInvites)
        .where(eq(managerInvites.token, token))
        .limit(1)
    : [];

  const expired = invite ? isManagerInviteExpired(invite.expiresAt) : false;
  const unavailable = !invite || Boolean(invite.usedAt) || expired;

  if (unavailable) {
    const reason = !invite
      ? "invalid"
      : invite.usedAt
        ? "used"
        : "expired";
    return (
      <AuthShell
        title={t(`${reason}Title`)}
        subtitle={t(`${reason}Body`)}
        footer={
          <Link
            href="/"
            className="text-[12.5px] font-semibold text-brand hover:underline"
          >
            {t("backHome")}
          </Link>
        }
      >
        <p className="rounded-xl bg-cream px-4 py-3 text-[12.5px] leading-relaxed text-muted">
          {t("inviteAskAdmin")}
        </p>
      </AuthShell>
    );
  }

  const error =
    params.error && !INVALID.has(params.error)
      ? t(`errors.${params.error}` as "errors.missing")
      : null;

  return (
    <AuthShell
      title={t("inviteTitle")}
      subtitle={t("inviteSubtitle")}
      footer={
        <p className="text-[12.5px] leading-relaxed text-muted">
          {t("inviteManagerHint")}
        </p>
      }
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
          {error}
        </p>
      ) : null}

      <form action={acceptManagerInvite} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="token" value={token} />
        <AuthField label={t("inviteFullName")}>
          <input
            name="fullName"
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            className={authInputClass}
          />
        </AuthField>
        <AuthField
          label={t("inviteEmail")}
          hint={invite.email ? t("inviteEmailLocked") : undefined}
        >
          <input
            name="email"
            type="email"
            required
            maxLength={160}
            autoComplete="email"
            defaultValue={invite.email ?? ""}
            readOnly={Boolean(invite.email)}
            className={cn(authInputClass, invite.email && "opacity-70")}
          />
        </AuthField>
        <AuthField label={t("invitePassword")}>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder={t("invitePasswordHint")}
            className={authInputClass}
          />
        </AuthField>
        <button
          type="submit"
          className={cn(buttonStyles({ size: "lg" }), "w-full")}
        >
          <UserCheck className="size-4" strokeWidth={2} />
          {t("inviteSubmit")}
        </button>
      </form>
    </AuthShell>
  );
}
