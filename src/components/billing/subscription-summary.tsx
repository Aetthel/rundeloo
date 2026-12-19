import { CircleAlert, Sparkles } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { ActivationNotice } from "@/components/billing/activation-notice";
import { ManageSubscription } from "@/components/billing/manage-subscription";
import { SettingsRow } from "@/components/settings/settings-row";
import { formatPrice, subscriptionState } from "@/lib/billing";
import type { BillingState } from "@/server/billing/queries";

/** Top strip of screen 20: the plan the user is on and what happens next. */
export async function SubscriptionSummary({
  billing,
  justPaid,
}: {
  billing: BillingState;
  justPaid: boolean;
}) {
  const [t, format, locale] = await Promise.all([
    getTranslations("billing.subscription"),
    getFormatter(),
    getLocale(),
  ]);
  const { subscription } = billing;

  // On Free the plans below already say so; only a payment in progress shows here.
  if (!subscription) {
    return justPaid ? (
      <div className="px-4 py-3">
        <ActivationNotice />
      </div>
    ) : null;
  }

  const state = subscriptionState(subscription);
  const day = (date: Date | null) =>
    date ? format.dateTime(date, { dateStyle: "long" }) : t("soon");
  const price =
    subscription.price &&
    `${formatPrice(subscription.price, locale)} ${t(
      subscription.interval === "yearly" ? "perYear" : "perMonth",
    )}`;
  const detail = {
    trial: () =>
      t("trial", { date: day(state.kind === "trial" ? state.date : null) }),
    renews: () =>
      t("renews", { date: day(state.kind === "renews" ? state.date : null) }),
    ends: () =>
      t("ends", { date: day(state.kind === "ends" ? state.date : null) }),
    pastDue: () => t("pastDue"),
  }[state.kind]();

  return (
    <div className="px-4 py-3">
      <SettingsRow
        icon={state.kind === "pastDue" ? CircleAlert : Sparkles}
        title={
          <h2>
            {t("proTitle")}
            {subscription.interval && (
              <span className="font-normal text-muted-foreground">
                {" "}
                · {t(subscription.interval)}
                {price && ` · ${price}`}
              </span>
            )}
          </h2>
        }
        detail={
          <span
            className={
              state.kind === "pastDue" ? "text-destructive" : undefined
            }
          >
            {detail}
          </span>
        }
      >
        <ManageSubscription
          tone={state.kind === "pastDue" ? "urgent" : "default"}
        />
      </SettingsRow>
    </div>
  );
}
