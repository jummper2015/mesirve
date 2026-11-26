"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ClocheMark } from "@/components/ui/cloche-mark";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function LocaleError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const t = useTranslations("errorPage");

  useEffect(() => {
    console.error("[app] error de página", error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error
      ? (error as Error & { digest?: string }).digest
      : undefined;

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col items-center px-4 pb-24 pt-16 text-center sm:px-6 sm:pt-24">
      <span className="flex size-16 items-center justify-center rounded-full bg-brand-soft">
        <ClocheMark className="size-7 text-brand" />
      </span>

      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
        500
      </p>
      <h1 className="mt-3 font-display text-[34px] font-semibold leading-[1.05] tracking-tight text-ink sm:text-[44px]">
        {t("title")}
      </h1>
      <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-muted">
        {t("body")}
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className={buttonStyles({ size: "lg" })}
        >
          {t("retry")}
        </button>
        <Link
          href="/"
          className={buttonStyles({ variant: "ghost", size: "lg" })}
        >
          {t("home")}
        </Link>
      </div>

      {digest ? (
        <p className="mt-8 text-[11px] text-muted">
          {t("digest")}: <span className="font-mono">{digest}</span>
        </p>
      ) : null}
    </main>
  );
}
