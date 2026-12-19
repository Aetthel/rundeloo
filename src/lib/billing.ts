import type { Database } from "@/types/database";

/** How Pro can be paid. Each one is a Stripe price found by its lookup key. */
export const BILLING_INTERVALS = ["monthly", "yearly"] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

/** Set by scripts/stripe-setup.mjs; the code never trusts a price id from the browser. */
export const PRICE_LOOKUP_KEYS: Record<BillingInterval, string> = {
  monthly: "rundeloo_pro_monthly",
  yearly: "rundeloo_pro_yearly",
};

/** Free days of Pro for an account that never had a subscription. */
export const TRIAL_DAYS = 7;

/** Amount in the smallest unit (cents), as Stripe gives it. */
export type Price = { amount: number; currency: string };
export type ProPrices = Record<BillingInterval, Price>;

/** "6,99 €" in Spanish, "€6.99" in English; whole amounts without decimals. */
export function formatPrice({ amount, currency }: Price, locale: string) {
  const value = amount / 100;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

/** What a year costs per month, rounded down to the cent. */
export function monthlyEquivalent(yearly: Price): Price {
  return { ...yearly, amount: Math.floor(yearly.amount / 12) };
}

/** How much cheaper paying yearly is, in whole percent (never negative). */
export function yearlySavings(prices: ProPrices) {
  const twelveMonths = prices.monthly.amount * 12;
  if (twelveMonths <= 0) return 0;
  return Math.max(
    0,
    Math.round(((twelveMonths - prices.yearly.amount) / twelveMonths) * 100),
  );
}

/** The parts of a Stripe subscription that the billing page shows. */
export type SubscriptionDetails = {
  status: string;
  interval: BillingInterval | null;
  price: Price | null;
  /** Unix seconds, as Stripe sends them. */
  trialEnd: number | null;
  periodEnd: number | null;
  cancelAt: number | null;
  cancelAtPeriodEnd: boolean;
};

export type SubscriptionState =
  | { kind: "trial"; date: Date }
  | { kind: "renews"; date: Date | null }
  | { kind: "ends"; date: Date | null }
  | { kind: "pastDue" };

const toDate = (seconds: number | null) =>
  seconds ? new Date(seconds * 1000) : null;

/** One line for the user: in trial, renewing, ending or waiting for a payment. */
export function subscriptionState(
  details: SubscriptionDetails,
): SubscriptionState {
  if (["past_due", "unpaid", "incomplete"].includes(details.status)) {
    return { kind: "pastDue" };
  }
  // A canceled plan (or trial) keeps Pro until it ends and charges nothing more.
  if (details.cancelAt || details.cancelAtPeriodEnd) {
    return {
      kind: "ends",
      date: toDate(details.cancelAt ?? details.periodEnd),
    };
  }
  const trialEnd = toDate(details.trialEnd);
  if (details.status === "trialing" && trialEnd) {
    return { kind: "trial", date: trialEnd };
  }
  return { kind: "renews", date: toDate(details.periodEnd) };
}

/** `metadata.app` of the Stripe product that grants Pro, set by scripts/stripe-setup.mjs. */
export const PRO_PRODUCT_APP = "rundeloo-pro";

/** Stripe would still charge it, or still give access. */
export const isLiveStatus = (status: string) =>
  status !== "canceled" && status !== "incomplete_expired";

/**
 * Stripe will charge it again. Only these block deleting the account: a
 * canceled plan that runs until its period end does not. A `cancel_at` set by
 * hand beyond the current period would still charge once more; the app ends
 * every non-renewing subscription when the account goes, so that is covered.
 */
export const willRenew = (
  details: Pick<
    SubscriptionDetails,
    "status" | "cancelAt" | "cancelAtPeriodEnd"
  >,
) =>
  isLiveStatus(details.status) &&
  !details.cancelAtPeriodEnd &&
  details.cancelAt === null;

type StoredSubscription = Pick<
  Database["public"]["Tables"]["subscriptions"]["Row"],
  "plan" | "status" | "current_period_end" | "cancel_at_period_end"
>;

/** What the webhook saves for a Stripe subscription. */
export function storedSubscription(
  details: Pick<
    SubscriptionDetails,
    "status" | "periodEnd" | "cancelAt" | "cancelAtPeriodEnd"
  >,
): StoredSubscription {
  const status: StoredSubscription["status"] =
    details.status === "active" || details.status === "trialing"
      ? "active"
      : isLiveStatus(details.status)
        ? "past_due"
        : "canceled";
  return {
    plan: status === "canceled" ? "free" : "premium",
    status,
    current_period_end: details.periodEnd
      ? new Date(details.periodEnd * 1000).toISOString()
      : null,
    // The portal may cancel with a date (cancel_at) instead of the flag.
    cancel_at_period_end:
      details.cancelAtPeriodEnd || details.cancelAt !== null,
  };
}
