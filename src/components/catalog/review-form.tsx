"use client";

import { Loader2, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { submitReview } from "@/app/actions/reviews";
import { buttonStyles } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const COMMENT_MAX = 600;

export function ReviewForm({
  productId,
  orderId,
  initialReview,
}: {
  productId: string;
  orderId: string;
  initialReview: { rating: number; comment: string | null } | null;
}) {
  const t = useTranslations("review");
  const router = useRouter();
  const [rating, setRating] = useState(initialReview?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(initialReview?.comment ?? "");
  const [pending, startTransition] = useTransition();

  const visible = hover || rating;

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating < 1) {
      toast.error(t("ratingRequired"));
      return;
    }

    startTransition(async () => {
      const result = await submitReview({
        productId,
        orderId,
        rating,
        comment: comment.trim() || null,
      });

      if (result.ok) {
        toast.success(t("saved"));
        router.refresh();
        return;
      }

      if (result.error === "auth") toast.error(t("authError"));
      else if (result.error === "not_eligible") toast.error(t("notEligible"));
      else toast.error(t("genericError"));
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-card border border-line bg-surface p-4 sm:p-5"
    >
      <h3 className="font-display text-[19px] font-semibold tracking-tight text-ink">
        {initialReview ? t("editTitle") : t("title")}
      </h3>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
        {t("subtitle")}
      </p>

      <fieldset className="mt-4">
        <legend className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          {t("rating")}
        </legend>
        <div className="mt-2 flex items-center gap-1.5">
          {Array.from({ length: 5 }).map((_, index) => {
            const value = index + 1;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setRating(value)}
                onMouseEnter={() => setHover(value)}
                onMouseLeave={() => setHover(0)}
                aria-label={t("starLabel", { count: value })}
                aria-pressed={rating === value}
                className="rounded-md p-1 transition-transform active:scale-95"
              >
                <Star
                  className={cn(
                    "size-7 transition-colors",
                    value <= visible
                      ? "fill-brand text-brand"
                      : "fill-transparent text-line",
                  )}
                  strokeWidth={1.5}
                />
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="mt-4 block">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          {t("comment")}
        </span>
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value.slice(0, COMMENT_MAX))}
          maxLength={COMMENT_MAX}
          rows={3}
          placeholder={t("commentPlaceholder")}
          className="mt-2 w-full resize-none rounded-xl border border-line bg-cream/40 px-3.5 py-2.5 text-[14px] leading-relaxed text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-brand/60 focus:bg-surface"
        />
        <span className="mt-1 block text-right text-[10.5px] tabular-nums text-muted">
          {comment.length}/{COMMENT_MAX}
        </span>
      </label>

      <button
        type="submit"
        disabled={pending}
        className={cn(
          buttonStyles({ size: "md" }),
          "mt-3 w-full disabled:opacity-60",
        )}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={2} />
        ) : (
          <Star className="size-4" strokeWidth={1.8} />
        )}
        {initialReview ? t("update") : t("submit")}
      </button>
    </form>
  );
}
