"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { openBillingPortal } from "@/server/billing/actions";

/** Opens Stripe's portal: change monthly or yearly, the card, invoices or cancel. */
export function ManageSubscription({
  tone = "default",
}: {
  tone?: "default" | "urgent";
}) {
  const t = useTranslations("billing.subscription");
  const errorText = useErrorText("billing.errors");
  const [state, formAction, pending] = useActionState(openBillingPortal, {});

  return (
    <form action={formAction} className="grid justify-items-end gap-2">
      <FormMessage message={errorText(state.error)} />
      <div>
        <SubmitButton
          className="pointer-coarse:h-11"
          variant={tone === "urgent" ? "default" : "outline"}
          pending={pending}
          label={t(tone === "urgent" ? "updateCard" : "manage")}
          pendingLabel={t("opening")}
        />
      </div>
    </form>
  );
}
