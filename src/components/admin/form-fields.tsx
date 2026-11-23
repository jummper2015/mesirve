import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-11 w-full rounded-xl border border-line bg-cream/40 px-3.5 text-[14px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-brand/60 focus:bg-surface";

export const textareaClass =
  "min-h-[92px] w-full rounded-xl border border-line bg-cream/40 px-3.5 py-2.5 text-[14px] leading-relaxed text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-brand/60 focus:bg-surface";

export const labelClass =
  "text-[11px] font-semibold uppercase tracking-wider text-muted";

export const hintClass = "mt-1 text-[11.5px] leading-relaxed text-muted";

export function Field({
  label,
  hint,
  htmlFor,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)} htmlFor={htmlFor}>
      <span className={labelClass}>{label}</span>
      {children}
      {hint ? <span className={hintClass}>{hint}</span> : null}
    </label>
  );
}

export function CheckboxField({
  name,
  label,
  hint,
  defaultChecked = true,
  disabled = false,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-cream/30 px-3.5 py-3 transition-colors hover:border-ink/15">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        disabled={disabled}
        className="mt-0.5 size-4 shrink-0 accent-brand"
      />
      <span>
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        {hint ? (
          <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
}
