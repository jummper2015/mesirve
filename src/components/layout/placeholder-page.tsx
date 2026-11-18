import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";

export async function PlaceholderPage({ title }: { title: string }) {
  const t = await getTranslations("common");

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col items-start px-4 py-16 sm:px-6 lg:py-24">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
        {title}
      </h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
        {t("comingSoonBody")}
      </p>
      <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="size-1.5 rounded-full bg-brand" />
        {t("comingSoon")}
      </span>
      <Link
        href="/"
        className={`${buttonStyles({ variant: "outline" })} mt-8`}
      >
        <ArrowLeft className="size-4" />
        {t("backHome")}
      </Link>
    </div>
  );
}
