import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";

import {
  isLiveStatus,
  PRO_PRODUCT_APP,
  storedSubscription,
} from "@/lib/billing";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireServerEnv } from "@/server/env";
import { getStripe } from "@/server/stripe";

const HANDLED_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

const userIdSchema = z.uuid();

async function syncSubscription(subscriptionId: string) {
  // Re-read from Stripe: duplicated or out-of-order events don't matter,
  // and a stale state is never written.
  const subscription = await getStripe().subscriptions.retrieve(
    subscriptionId,
    { expand: ["items.data.price.product"] },
  );
  // Only Rundeloo Pro grants Pro, whatever else the Stripe account sells.
  const product = subscription.items.data[0]?.price.product;
  if (
    typeof product !== "object" ||
    product.deleted ||
    product.metadata.app !== PRO_PRODUCT_APP
  ) {
    console.warn(`Ignored subscription of another product: ${subscription.id}`);
    return;
  }
  const supabase = createAdminClient();
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  // metadata.user_id is set by the server when it creates the Checkout.
  const metadataUserId = userIdSchema.safeParse(subscription.metadata.user_id);
  let userId = metadataUserId.success ? metadataUserId.data : null;

  if (!userId) {
    const { data, error } = await supabase
      .from("subscriptions")
      .select("user_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
    if (error) throw error;
    userId = data?.user_id ?? null;
  }

  if (!userId) {
    // Thrown so Stripe retries and the case stays visible.
    throw new Error(
      `Subscription without an associated user: ${subscription.id}`,
    );
  }

  const stored = storedSubscription({
    status: subscription.status,
    periodEnd: subscription.items.data[0]?.current_period_end ?? null,
    cancelAt: subscription.cancel_at,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  });

  if (stored.status === "canceled") {
    // Canceling an old subscription must not remove the plan from the new one.
    const { data, error } = await supabase
      .from("subscriptions")
      .select("stripe_subscription_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (
      data?.stripe_subscription_id &&
      data.stripe_subscription_id !== subscription.id
    ) {
      return;
    }
  }

  const { error } = await supabase.from("subscriptions").upsert(
    {
      user_id: userId,
      ...stored,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscription.id,
    },
    { onConflict: "user_id" },
  );
  // 23503: the account was deleted. A subscription still alive for it (a
  // payment finished after the deletion) is ended so nobody is charged.
  if (error?.code === "23503") {
    if (isLiveStatus(subscription.status)) {
      await getStripe().subscriptions.cancel(subscription.id);
      console.error(
        `Ended a subscription of a deleted account: ${subscription.id}`,
      );
    }
    return;
  }
  if (error) throw error;
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  // The signature is computed over the exact body: it must be read as text.
  const body = await request.text();
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      requireServerEnv("STRIPE_WEBHOOK_SECRET"),
    );
  } catch {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  if (!HANDLED_EVENTS.has(event.type)) {
    return NextResponse.json({ received: true });
  }

  try {
    const { id } = event.data.object as Stripe.Subscription;
    await syncSubscription(id);
  } catch (error) {
    // A 500 makes Stripe retry the event later.
    console.error("Stripe webhook error", event.id, error);
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
