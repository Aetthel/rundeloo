"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

const EVERY_MS = 2000;
const TRIES = 15;

/**
 * Back from Checkout before Stripe's webhook has saved the plan: asks the
 * server again every 2 seconds for half a minute, then explains the wait.
 */
export function ActivationNotice() {
  const t = useTranslations("billing.activation");
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const waiting = tries < TRIES;

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      router.refresh();
      setTries((count) => count + 1);
    }, EVERY_MS);
    return () => clearTimeout(timer);
  }, [router, tries, waiting]);

  return (
    <p role="status" className="flex items-center gap-2 text-sm">
      {waiting && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {t(waiting ? "waiting" : "slow")}
    </p>
  );
}
