"use client";

import { useRouter } from "@/i18n/navigation";
import { useEffect } from "react";

/** Refresca el estado del pedido sin recargar la página. */
export function TrackingRefresh({ seconds = 45 }: { seconds?: number }) {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);

  return null;
}
