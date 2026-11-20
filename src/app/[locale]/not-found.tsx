import { getLocale, getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui/button";
import { ClocheMark } from "@/components/ui/cloche-mark";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

export default async function NotFound() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "notFound" });

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col items-center px-4 pb-24 pt-16 text-center sm:px-6 sm:pt-24">
      <span className="flex size-16 items-center justify-center rounded-full bg-brand-soft">
        <ClocheMark className="size-7 text-brand" />
      </span>

      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
        404
      </p>
      <h1 className="mt-3 font-display text-[34px] font-semibold leading-[1.05] tracking-tight text-ink sm:text-[44px]">
        {t("title")}
      </h1>
      <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-muted">
        {t("body")}
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/catalogo" className={buttonStyles({ size: "lg" })}>
          {t("catalog")}
        </Link>
        <Link
          href="/"
          className={buttonStyles({ variant: "ghost", size: "lg" })}
        >
          {t("home")}
        </Link>
      </div>
    </main>
  );
}
