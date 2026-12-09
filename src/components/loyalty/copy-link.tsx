"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function CopyLink({
  value,
  label,
  copiedLabel,
  className,
}: {
  value: string;
  label: string;
  copiedLabel: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // El usuario puede seleccionar el enlace manualmente.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[11.5px] font-semibold text-ink transition-colors hover:border-ink/20 hover:bg-cream",
        className,
      )}
    >
      {copied ? (
        <Check className="size-3.5 text-leaf" strokeWidth={2.4} />
      ) : (
        <Copy className="size-3.5" strokeWidth={2} />
      )}
      {copied ? copiedLabel : label}
    </button>
  );
}
