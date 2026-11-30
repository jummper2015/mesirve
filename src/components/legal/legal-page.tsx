import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { LegalDoc } from "@/lib/legal-content";

export function LegalPage({
  doc,
  eyebrow,
  contactLabel,
}: {
  doc: LegalDoc;
  eyebrow: string;
  contactLabel: string;
}) {
  return (
    <main className="mx-auto w-full max-w-[780px] px-4 pb-24 pt-10 sm:px-6 lg:pt-14">
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="size-1.5 rounded-full bg-brand" />
        {eyebrow}
      </span>

      <h1 className="mt-4 font-display text-[36px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl">
        {doc.title}
      </h1>
      <p className="mt-3 text-[12px] font-medium uppercase tracking-wider text-muted">
        {doc.updated}
      </p>
      <p className="mt-5 max-w-[65ch] text-[15.5px] leading-relaxed text-muted">
        {doc.intro}
      </p>

      <div className="mt-10 space-y-9">
        {doc.sections.map((section, index) => (
          <section key={section.title}>
            <h2 className="flex items-baseline gap-3 font-display text-[22px] font-semibold tracking-tight text-ink">
              <span className="font-mono text-[11px] font-medium text-brand">
                {String(index + 1).padStart(2, "0")}
              </span>
              {section.title}
            </h2>
            <div className="mt-3 space-y-3 border-l border-line pl-5">
              {section.body.map((paragraph) => (
                <p
                  key={paragraph}
                  className="text-[14px] leading-relaxed text-muted"
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>

      <aside className="mt-12 rounded-card border border-line bg-surface p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-leaf/10 text-leaf">
            <ShieldCheck className="size-5" strokeWidth={1.8} />
          </span>
          <div>
            <h2 className="font-display text-[20px] font-semibold tracking-tight text-ink">
              {doc.contactTitle}
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              {doc.contactBody}
            </p>
            <Link
              href="/contacto"
              className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand hover:underline"
            >
              {contactLabel}
              <ArrowUpRight className="size-3.5" strokeWidth={2} />
            </Link>
          </div>
        </div>
      </aside>
    </main>
  );
}
