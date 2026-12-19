import "server-only";

import type Stripe from "stripe";

import { isLiveStatus } from "@/lib/billing";
import { getStripe } from "@/server/stripe";

type BillingUser = { id: string; email?: string };

// Only list calls here, never Search: Search can miss what was created in the
// last minute, and these answers decide payments and account deletion.

export const isLive = (subscription: Stripe.Subscription) =>
  isLiveStatus(subscription.status);

export const customerIdOf = (subscription: Stripe.Subscription) =>
  typeof subscription.customer === "string"
    ? subscription.customer
    : subscription.customer.id;

/** The user's Stripe customers: the one the webhook saved and any tagged with the user id. */
export async function customersOf(
  user: BillingUser,
  savedId: string | null,
): Promise<string[]> {
  const ids = new Set(savedId ? [savedId] : []);
  if (user.email) {
    const { data } = await getStripe().customers.list({
      email: user.email,
      limit: 100,
    });
    for (const customer of data) {
      if (customer.metadata.user_id === user.id) ids.add(customer.id);
    }
  }
  return [...ids];
}

/** Every subscription of these customers, canceled ones included. */
export async function subscriptionsOf(
  customerIds: string[],
): Promise<Stripe.Subscription[]> {
  const stripe = getStripe();
  const lists = await Promise.all(
    customerIds.map((customer) =>
      stripe.subscriptions.list({ customer, status: "all", limit: 100 }),
    ),
  );
  return lists.flatMap((list) => list.data);
}

/**
 * Whether this email ever subscribed, from any customer: an account deleted
 * and opened again with the same email gets no second trial.
 */
export async function emailHadSubscription(email: string | undefined) {
  if (!email) return false;
  const { data } = await getStripe().customers.list({ email, limit: 100 });
  const subscriptions = await subscriptionsOf(data.map((item) => item.id));
  return subscriptions.length > 0;
}

/**
 * One Stripe customer per user, created before Checkout so that every
 * subscription lands on it and the portal shows them all. The idempotency key
 * stops two tabs from creating two customers at once.
 */
export async function getOrCreateCustomer(
  user: BillingUser,
  savedId: string | null,
): Promise<string> {
  if (savedId) return savedId;
  const [existing] = await customersOf(user, null);
  if (existing) return existing;
  const customer = await getStripe().customers.create(
    { email: user.email, metadata: { user_id: user.id } },
    { idempotencyKey: `customer-${user.id}` },
  );
  return customer.id;
}

/** Closes the payment pages still open for these customers. */
export async function expireOpenCheckouts(customerIds: string[]) {
  const stripe = getStripe();
  const lists = await Promise.all(
    customerIds.map((customer) =>
      stripe.checkout.sessions.list({ customer, status: "open", limit: 100 }),
    ),
  );
  await Promise.all(
    lists
      .flatMap((list) => list.data)
      .map((session) => stripe.checkout.sessions.expire(session.id)),
  );
}

/** Ends these subscriptions now, without a refund: used when the account goes. */
export async function endNow(subscriptionIds: string[]) {
  const stripe = getStripe();
  await Promise.all(
    subscriptionIds.map((id) => stripe.subscriptions.cancel(id)),
  );
}
