"use client";

import dynamic from "next/dynamic";

export const OrderMapClient = dynamic(
  () => import("./order-map").then((mod) => mod.OrderMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[260px] w-full animate-pulse rounded-2xl border border-line bg-cream/70" />
    ),
  },
);
