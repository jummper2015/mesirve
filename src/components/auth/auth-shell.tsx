import { ClocheMark } from "@/components/ui/cloche-mark";
import { Link } from "@/i18n/navigation";

export const authInputClass =
  "h-11 w-full rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-brand/60 focus:bg-surface";

export function AuthField({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
        {label}
      </span>
      {children}
      {hint ? <span className="text-[11px] text-muted">{hint}</span> : null}
    </label>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-[460px] flex-col px-4 py-10 sm:py-14">
      <Link href="/" className="flex items-center gap-2 text-ink">
        <ClocheMark className="size-7 text-brand" />
        <span className="font-display text-[19px] font-semibold tracking-tight">
          MESIRVE
        </span>
      </Link>

      <div className="mt-7 rounded-card border border-line bg-surface p-6 shadow-[0_24px_60px_-40px_rgba(20,17,15,0.35)] sm:p-7">
        <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight text-ink">
          {title}
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          {subtitle}
        </p>
        <div className="mt-6">{children}</div>
      </div>

      {footer ? <div className="mt-5 text-center">{footer}</div> : null}
    </main>
  );
}
