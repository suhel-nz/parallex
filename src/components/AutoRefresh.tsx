"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

export function AutoRefresh({ enabled, intervalMs = 5000 }: { enabled: boolean; intervalMs?: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!enabled) return;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      if (isPending) return;
      startTransition(() => {
        router.refresh();
      });
    }, intervalMs);
    return () => window.clearInterval(interval);
  }, [enabled, intervalMs, isPending, router, startTransition]);

  return null;
}
