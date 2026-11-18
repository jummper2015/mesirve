import { cn } from "@/lib/utils";

/**
 * Placeholder art until real photography lands.
 * The plate rings are the MESIRVE signature motif, not a loading state.
 */
export function DishArt({
  tint,
  monogram,
  className,
}: {
  tint: string;
  monogram: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-card bg-gradient-to-br",
        tint,
        className,
      )}
    >
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full text-white/35"
      >
        <circle cx="100" cy="100" r="62" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="100" cy="100" r="48" fill="none" stroke="currentColor" strokeWidth="0.75" />
        <circle cx="100" cy="100" r="34" fill="currentColor" opacity="0.18" />
        <path
          d="M22 168c26-14 48-20 78-20s52 6 78 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          opacity="0.5"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-3xl font-semibold tracking-tight text-ink/35">
        {monogram}
      </span>
    </div>
  );
}
