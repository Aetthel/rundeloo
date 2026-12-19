"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

const EVERY_MS = 2000;
const TRIES = 15;

/**
 * Back from Checkout before Stripe's webhook has saved the plan: asks the
 * server again every 2 seconds for half a minute. The same status node then
 * says Pro is active, or explains the wait, so screen readers hear the outcome.
 */
export function ActivationNotice({ active }: { active: boolean }) {
  const t = useTranslations("billing.activation");
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const waiting = !active && tries < TRIES;

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      router.refresh();
      setTries((count) => count + 1);
    }, EVERY_MS);
    return () => clearTimeout(timer);
  }, [router, tries, waiting]);

  const message = active ? "active" : waiting ? "waiting" : "slow";

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <p role="status" className="flex items-center gap-2 text-sm">
        {waiting && (
          <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden />
        )}
        {t(message)}
      </p>
      {message === "slow" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="pointer-coarse:h-11"
          onClick={() => setTries(0)}
        >
          {t("checkAgain")}
        </Button>
      )}
    </div>
  );
}
