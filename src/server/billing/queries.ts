import "server-only";

import { cacheLife } from "next/cache";
import type Stripe from "stripe";

import {
  type BillingInterval,
  PRICE_LOOKUP_KEYS,
  type ProPrices,
  type SubscriptionDetails,
  willRenew,
} from "@/lib/billing";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth/session";
import {
  customersOf,
  emailHadSubscription,
  isLive,
  subscriptionsOf,
} from "@/server/billing/customers";
import { servePreviewData } from "@/server/preview";
import { getStripe } from "@/server/stripe";
import type { Database } from "@/types/database";

type SubscriptionRow = Pick<
  Database["public"]["Tables"]["subscriptions"]["Row"],
  | "plan"
  | "status"
  | "stripe_customer_id"
  | "stripe_subscription_id"
  | "current_period_end"
  | "cancel_at_period_end"
>;

export type BillingState = {
  /** Pro can be bought: Stripe is set up and has both prices. */
  prices: ProPrices | null;
  /** Never had a subscription, so Checkout adds the free trial. */
  trialEligible: boolean;
  /** A subscription still alive in Stripe (trial, paid, unpaid or ending). */
  subscription: SubscriptionDetails | null;
};

export const PREVIEW_PRICES: ProPrices = {
  monthly: { amount: 699, currency: "eur" },
  yearly: { amount: 5900, currency: "eur" },
};

/**
 * Price ids by interval, for Checkout. Read fresh, not from the cache: right
 * after a price change the cached id is already inactive and Stripe refuses it.
 */
export async function getProPriceIds(): Promise<Record<
  BillingInterval,
  string
> | null> {
  const prices = await fetchPrices();
  return prices && { monthly: prices.monthly.id, yearly: prices.yearly.id };
}

async function loadPrices() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  try {
    return await cachedPrices();
  } catch (error) {
    // Errors are not cached: the next request asks Stripe again.
    console.error("Could not read Stripe prices", error);
    return null;
  }
}

/** Changing a price in Stripe shows on screen 20 within the hour. */
async function cachedPrices() {
  "use cache";
  cacheLife("hours");
  const prices = await fetchPrices();
  // Thrown, not cached: missing prices show up as soon as they are created.
  if (!prices) throw new Error("Pro prices are not set up in Stripe");
  return prices;
}

async function fetchPrices() {
  const { data } = await getStripe().prices.list({
    lookup_keys: Object.values(PRICE_LOOKUP_KEYS),
    active: true,
  });
  const byInterval = (interval: BillingInterval) => {
    const price = data.find(
      (item) => item.lookup_key === PRICE_LOOKUP_KEYS[interval],
    );
    return price?.unit_amount != null
      ? { id: price.id, amount: price.unit_amount, currency: price.currency }
      : null;
  };
  const monthly = byInterval("monthly");
  const yearly = byInterval("yearly");
  return monthly && yearly ? { monthly, yearly } : null;
}

/** The user's row: readable through RLS, written only by the Stripe webhook. */
export async function getSubscriptionRow(
  userId: string,
): Promise<SubscriptionRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .select(
      "plan, status, stripe_customer_id, stripe_subscription_id, current_period_end, cancel_at_period_end",
    )
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Could not read subscription: ${error.code}`);
  return data;
}

function detailsOf(subscription: Stripe.Subscription): SubscriptionDetails {
  const item = subscription.items.data[0];
  const recurring = item?.price.recurring?.interval;
  return {
    status: subscription.status,
    interval:
      recurring === "year"
        ? "yearly"
        : recurring === "month"
          ? "monthly"
          : null,
    price:
      item?.price.unit_amount != null
        ? { amount: item.price.unit_amount, currency: item.price.currency }
        : null,
    trialEnd: subscription.trial_end,
    periodEnd: item?.current_period_end ?? null,
    cancelAt: subscription.cancel_at,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  };
}

export type DeletionCheck = {
  /** A subscription that will charge again: the user must cancel it first. */
  renewing: boolean;
  /** Canceled subscriptions still running until their period end. */
  ending: string[];
  /** The user's Stripe customers. */
  customers: string[];
};

/**
 * What Stripe has for this user before deleting the account, asked to Stripe
 * itself. Null when Stripe can't answer: the caller must not assume "nothing".
 */
export async function checkAccountDeletion(user: {
  id: string;
  email?: string;
}): Promise<DeletionCheck | null> {
  // Without Stripe there is nothing to charge, but only in development:
  // in production a missing key must not let an account go.
  if (!process.env.STRIPE_SECRET_KEY) {
    return process.env.NODE_ENV === "production"
      ? null
      : { renewing: false, ending: [], customers: [] };
  }
  try {
    const row = await getSubscriptionRow(user.id);
    const customers = await customersOf(user, row?.stripe_customer_id ?? null);
    const live = (await subscriptionsOf(customers)).filter(isLive);
    const renews = (item: (typeof live)[number]) =>
      willRenew({
        status: item.status,
        cancelAt: item.cancel_at,
        cancelAtPeriodEnd: item.cancel_at_period_end,
      });
    return {
      renewing: live.some(renews),
      ending: live.filter((item) => !renews(item)).map((item) => item.id),
      customers,
    };
  } catch (error) {
    console.error("Could not check the subscription in Stripe", error);
    return null;
  }
}

/** What the database knows, when Stripe can't be reached. */
function detailsFromRow(row: SubscriptionRow): SubscriptionDetails {
  const periodEnd = row.current_period_end
    ? Math.floor(new Date(row.current_period_end).getTime() / 1000)
    : null;
  return {
    status: row.status,
    interval: null,
    price: null,
    trialEnd: null,
    periodEnd,
    cancelAt: null,
    cancelAtPeriodEnd: row.cancel_at_period_end,
  };
}

const PREVIEW_STATES: Record<string, Partial<SubscriptionDetails>> = {
  trial: { status: "trialing", trialEnd: 1_798_000_000 },
  pro: { status: "active" },
  ends: { status: "active", cancelAtPeriodEnd: true },
  pastDue: { status: "past_due" },
};

/**
 * Screen 20. `preview` picks a sample subscription in the dev preview
 * (`?preview=trial|pro|ends|pastDue`); it is ignored with a real session.
 */
export async function getBillingState(preview?: string): Promise<BillingState> {
  if (await servePreviewData()) {
    const state = preview ? PREVIEW_STATES[preview] : undefined;
    return {
      prices: PREVIEW_PRICES,
      trialEligible: !state,
      subscription: state
        ? {
            status: "active",
            interval: "monthly",
            price: PREVIEW_PRICES.monthly,
            trialEnd: null,
            periodEnd: 1_800_000_000,
            cancelAt: null,
            cancelAtPeriodEnd: false,
            ...state,
          }
        : null,
    };
  }

  const user = await requireUser();
  const [row, prices] = await Promise.all([
    getSubscriptionRow(user.id),
    loadPrices(),
  ]);

  return {
    prices: prices && {
      monthly: {
        amount: prices.monthly.amount,
        currency: prices.monthly.currency,
      },
      yearly: {
        amount: prices.yearly.amount,
        currency: prices.yearly.currency,
      },
    },
    trialEligible: prices ? await trialEligible(user, row) : false,
    subscription: await liveSubscription(row),
  };
}

/**
 * Settings: whether the user is on Pro, counting a trial, a failed payment or
 * a canceled plan that hasn't ended, like screen 20 does.
 */
export async function hasProPlan(): Promise<boolean> {
  if (await servePreviewData()) return false;
  const user = await requireUser();
  const row = await getSubscriptionRow(user.id);
  return row?.plan === "premium" && row.status !== "canceled";
}

/** Same rule as startCheckout, so the button never promises a trial it won't give. */
async function trialEligible(
  user: { id: string; email?: string },
  row: SubscriptionRow | null,
) {
  if (row?.stripe_customer_id || row?.stripe_subscription_id) return false;
  try {
    return !(await emailHadSubscription(user.email));
  } catch (error) {
    console.error("Could not check past subscriptions in Stripe", error);
    return false;
  }
}

async function liveSubscription(
  row: SubscriptionRow | null,
): Promise<SubscriptionDetails | null> {
  if (!row?.stripe_subscription_id || row.status === "canceled") return null;
  try {
    const subscription = await getStripe().subscriptions.retrieve(
      row.stripe_subscription_id,
    );
    return subscription.status === "canceled" ||
      subscription.status === "incomplete_expired"
      ? null
      : detailsOf(subscription);
  } catch (error) {
    console.error("Could not read the subscription from Stripe", error);
    return detailsFromRow(row);
  }
}
