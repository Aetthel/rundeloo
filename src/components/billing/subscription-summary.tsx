import { CircleAlert, Sparkles } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { ManageSubscription } from "@/components/billing/manage-subscription";
import { SettingsRow } from "@/components/settings/settings-row";
import { formatPrice, subscriptionState } from "@/lib/billing";
import { getUserClock } from "@/server/account/clock";
import type { BillingState } from "@/server/billing/queries";

/** Top strip of screen 20: the plan the user is on and what happens next. */
export async function SubscriptionSummary({
  billing,
}: {
  billing: BillingState;
}) {
  // On Free the plans below already say so.
  const { subscription } = billing;
  if (!subscription) return null;

  const [t, format, locale, { timeZone }] = await Promise.all([
    getTranslations("billing.subscription"),
    getFormatter(),
    getLocale(),
    getUserClock(),
  ]);

  const state = subscriptionState(subscription);
  const day = (date: Date | null) =>
    date ? format.dateTime(date, { dateStyle: "long", timeZone }) : t("soon");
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
            <span className="sr-only">{t("heading")} </span>
            {t("proTitle")}
            {subscription.interval && (
              <span className="font-normal text-muted-foreground">
                <Dot />
                {t(subscription.interval)}
                {price && (
                  <>
                    <Dot />
                    {price}
                  </>
                )}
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

/** A separator screen readers skip ("middle dot" otherwise). */
function Dot() {
  return <span aria-hidden> · </span>;
}
