"use server";

import "server-only";

import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { TRIAL_DAYS } from "@/lib/billing";
import { getSiteUrl } from "@/lib/site-url";
import { intervalSchema } from "@/lib/validations/billing";
import { requireUser } from "@/server/auth/session";
import {
  customerIdOf,
  customersOf,
  emailHadSubscription,
  getOrCreateCustomer,
  isLive,
  subscriptionsOf,
} from "@/server/billing/customers";
import { getProPriceIds, getSubscriptionRow } from "@/server/billing/queries";
import { servePreviewData } from "@/server/preview";
import { getStripe } from "@/server/stripe";

export type BillingActionState = { error?: string };

const billingUrl = () => `${getSiteUrl()}/settings/billing`;
const stripeLocale = async () => ((await getLocale()) === "es" ? "es" : "en");

/**
 * "Upgrade to Pro": opens Stripe Checkout for the chosen interval. Who pays,
 * the price and the trial are decided here, never by the browser. Someone who
 * already has a live subscription goes to the portal instead, so nobody pays twice.
 */
export async function startCheckout(
  _prev: BillingActionState,
  formData: FormData,
): Promise<BillingActionState> {
  if (await servePreviewData()) return { error: "previewOnly" };
  const user = await requireUser();
  const interval = intervalSchema.safeParse(formData.get("interval"));
  if (!interval.success) return { error: "unexpected" };

  let url: string | null;
  try {
    const row = await getSubscriptionRow(user.id);
    const savedId = row?.stripe_customer_id ?? null;
    // Stripe, not the row, says what exists: the webhook may not have run yet.
    const subscriptions = await subscriptionsOf(
      await customersOf(user, savedId),
    );
    const live = subscriptions.find(isLive);
    if (live) {
      url = await portalUrl(customerIdOf(live));
    } else {
      const priceIds = await getProPriceIds();
      if (!priceIds) return { error: "unavailable" };
      const trial =
        subscriptions.length === 0 &&
        !row?.stripe_subscription_id &&
        !(await emailHadSubscription(user.email));

      const session = await getStripe().checkout.sessions.create({
        mode: "subscription",
        // The shortest Stripe allows: an old payment page can't be paid hours later.
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
        line_items: [{ price: priceIds[interval.data], quantity: 1 }],
        // Always the same customer, so the portal shows every subscription.
        customer: await getOrCreateCustomer(user, savedId),
        client_reference_id: user.id,
        // Read by the webhook to know whose subscription it is.
        subscription_data: {
          metadata: { user_id: user.id },
          ...(trial ? { trial_period_days: TRIAL_DAYS } : {}),
        },
        locale: await stripeLocale(),
        success_url: `${billingUrl()}?checkout=success`,
        cancel_url: billingUrl(),
      });
      url = session.url;
    }
  } catch (error) {
    console.error("Could not start checkout", user.id, error);
    return { error: "checkoutFailed" };
  }
  if (!url) return { error: "checkoutFailed" };
  redirect(url);
}

/** "Manage subscription": Stripe's portal to change the interval, the card or cancel. */
export async function openBillingPortal(): Promise<BillingActionState> {
  if (await servePreviewData()) return { error: "previewOnly" };

  const user = await requireUser();
  let url: string | null;
  try {
    const row = await getSubscriptionRow(user.id);
    const savedId = row?.stripe_customer_id ?? null;
    // The customer of a live subscription first, in case the row is behind.
    const live = (await subscriptionsOf(await customersOf(user, savedId))).find(
      isLive,
    );
    url = await portalUrl(live ? customerIdOf(live) : savedId);
  } catch (error) {
    console.error("Could not open the billing portal", user.id, error);
    return { error: "portalFailed" };
  }
  if (!url) return { error: "portalFailed" };
  redirect(url);
}

async function portalUrl(customerId: string | null) {
  if (!customerId) return null;
  const stripe = getStripe();
  // Made by scripts/stripe-setup.mjs; without it, the account's default portal.
  const { data } = await stripe.billingPortal.configurations.list({
    active: true,
    limit: 20,
  });
  const configuration = data.find((item) => item.metadata?.app === "rundeloo");
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: billingUrl(),
    locale: await stripeLocale(),
    ...(configuration ? { configuration: configuration.id } : {}),
  });
  return session.url;
}
