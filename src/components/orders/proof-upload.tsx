"use client";

import { UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { uploadPaymentProof } from "@/app/actions/upload-proof";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function ProofUpload({
  orderId,
  showTxHash,
  hasProof,
}: {
  orderId: string;
  showTxHash: boolean;
  hasProof: boolean;
}) {
  const t = useTranslations("order");
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await uploadPaymentProof(formData);
      if (!result.ok) {
        toast.error(t(`proofErrors.${result.code}`));
        return;
      }
      formRef.current?.reset();
      setFileLabel(null);
      toast.success(t("proofSuccess"));
      router.refresh();
    });
  }

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setFileLabel(null);
      return;
    }
    if (!ALLOWED.includes(file.type)) {
      toast.error(t("proofErrors.file_type"));
      event.target.value = "";
      setFileLabel(null);
      return;
    }
    if (file.size > MAX_SIZE) {
      toast.error(t("proofErrors.file_size"));
      event.target.value = "";
      setFileLabel(null);
      return;
    }
    setFileLabel(file.name);
  }

  return (
    <form ref={formRef} action={handleSubmit} className="mt-3 space-y-2.5">
      <input type="hidden" name="orderId" value={orderId} />

      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-line bg-cream/40 px-3.5 py-3 transition-colors hover:border-brand/40 hover:bg-brand-soft/30">
        <UploadCloud className="size-4 shrink-0 text-brand" strokeWidth={1.8} />
        <span className="min-w-0 flex-1 truncate text-[12px] text-ink">
          {fileLabel ?? t("proofChoose")}
        </span>
        <span className="shrink-0 text-[10px] text-muted">{t("proofHint")}</span>
        <input
          type="file"
          name="proof"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={handleFile}
          className="sr-only"
        />
      </label>

      <input
        name="reference"
        maxLength={160}
        placeholder={t("proofReference")}
        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[12px] text-ink outline-none placeholder:text-muted/70 focus:border-brand/60"
      />

      {showTxHash ? (
        <input
          name="txHash"
          maxLength={200}
          placeholder={t("proofTxHash")}
          className="h-10 w-full rounded-xl border border-line bg-surface px-3 font-mono text-[11.5px] text-ink outline-none placeholder:font-sans placeholder:text-muted/70 focus:border-brand/60"
        />
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className={cn(buttonStyles({ size: "sm" }), "w-full")}
      >
        {pending
          ? t("proofSending")
          : hasProof
            ? t("proofReplace")
            : t("proofSubmit")}
      </button>
    </form>
  );
}
