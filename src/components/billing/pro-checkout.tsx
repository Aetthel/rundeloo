"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  BILLING_INTERVALS,
  type BillingInterval,
  formatPrice,
  monthlyEquivalent,
  type ProPrices,
  TRIAL_DAYS,
  yearlySavings,
} from "@/lib/billing";
import { cn } from "@/lib/utils";
import { startCheckout } from "@/server/billing/actions";

/** Monthly or yearly, the price it costs, and the button to Stripe Checkout. */
export function ProCheckout({
  prices,
  trialEligible,
}: {
  prices: ProPrices;
  trialEligible: boolean;
}) {
  const t = useTranslations("billing.checkout");
  const errorText = useErrorText("billing.errors");
  const locale = useLocale();
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [state, formAction, pending] = useActionState(startCheckout, {});
  const savings = yearlySavings(prices);
  const price = formatPrice(prices[interval], locale);
  const per = t(interval === "monthly" ? "perMonth" : "perYear");

  return (
    <form action={formAction} className="mt-auto grid gap-3">
      <input type="hidden" name="interval" value={interval} />
      <div
        role="group"
        aria-label={t("interval")}
        className="flex w-full gap-0.5 rounded-lg border p-0.5 sm:w-80"
      >
        {BILLING_INTERVALS.map((value) => (
          <Button
            key={value}
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={interval === value}
            onClick={() => setInterval(value)}
            className={cn(
              "h-7 flex-1 text-muted-foreground pointer-coarse:h-11",
              interval === value &&
                "border-foreground/60 bg-foreground/10 text-foreground hover:bg-foreground/10 forced-colors:border-[Highlight]",
            )}
          >
            {t(value)}
            {value === "yearly" && savings > 0 && (
              <span className="text-status-offer">
                {t("save", { percent: savings })}
              </span>
            )}
          </Button>
        ))}
      </div>

      {/* Read again when the interval changes. */}
      <div aria-live="polite" className="grid gap-0.5">
        <p className="flex items-baseline gap-1.5">
          <span className="text-2xl font-semibold tracking-tight">{price}</span>
          <span className="text-sm text-muted-foreground">{per}</span>
        </p>
        <p className="text-sm text-muted-foreground">
          {interval === "yearly"
            ? t("yearlyDetail", {
                monthly: formatPrice(monthlyEquivalent(prices.yearly), locale),
              })
            : t("monthlyDetail")}
        </p>
      </div>

      <FormMessage message={errorText(state.error)} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div>
          <SubmitButton
            className="pointer-coarse:h-11"
            pending={pending}
            label={
              trialEligible
                ? t("startTrial", { days: TRIAL_DAYS })
                : t("upgrade")
            }
            pendingLabel={t("pending")}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {trialEligible
            ? t("trialTerms", { days: TRIAL_DAYS, price, per })
            : t("terms")}
        </p>
      </div>
    </form>
  );
}
