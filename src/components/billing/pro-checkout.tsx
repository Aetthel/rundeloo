"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useId, useState } from "react";

import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import {
  BILLING_INTERVALS,
  type BillingInterval,
  formatPrice,
  monthlyEquivalent,
  type ProPrices,
  TRIAL_DAYS,
  yearlySavings,
} from "@/lib/billing";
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
  const termsId = useId();
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [state, formAction, pending] = useActionState(startCheckout, {});
  const savings = yearlySavings(prices);
  const price = formatPrice(prices[interval], locale);
  const per = t(interval === "monthly" ? "perMonth" : "perYear");

  return (
    <form action={formAction} className="mt-auto grid gap-3">
      {/* A choice of one: native radios drawn as a segmented control. */}
      <fieldset className="flex w-full gap-0.5 rounded-lg border p-0.5 sm:w-80">
        <legend className="sr-only">{t("interval")}</legend>
        {BILLING_INTERVALS.map((value) => (
          <label
            key={value}
            className="flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent text-sm font-medium text-muted-foreground transition-colors hover:bg-accent has-checked:border-foreground/60 has-checked:bg-foreground/10 has-checked:text-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 has-focus-visible:outline-2 has-focus-visible:outline-transparent forced-colors:has-checked:border-[Highlight] pointer-coarse:h-11"
          >
            <input
              type="radio"
              name="interval"
              value={value}
              checked={interval === value}
              onChange={() => setInterval(value)}
              className="sr-only"
            />
            {t(value)}
            {value === "yearly" && savings > 0 && (
              <>
                <span className="text-status-offer" aria-hidden>
                  {t("save", { percent: savings })}
                </span>
                <span className="sr-only">
                  {t("saveLong", { percent: savings })}
                </span>
              </>
            )}
          </label>
        ))}
      </fieldset>

      {/* Read again, whole, when the interval changes. */}
      <div aria-live="polite" aria-atomic className="grid gap-0.5">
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
            describedBy={termsId}
          />
        </div>
        <p id={termsId} className="text-sm text-muted-foreground">
          {trialEligible
            ? t("trialTerms", { days: TRIAL_DAYS, price, per })
            : t("terms")}
        </p>
      </div>
    </form>
  );
}
