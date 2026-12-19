// Creates or updates Rundeloo Pro in Stripe: the product, its two prices and
// the customer portal. Safe to run again. Test mode only unless --live.
//
//   node --env-file=.env.local scripts/stripe-setup.mjs
import Stripe from "stripe";

const PRICES = [
  {
    lookupKey: "rundeloo_pro_monthly",
    amount: 699,
    interval: "month",
    nickname: "Pro monthly",
  },
  {
    lookupKey: "rundeloo_pro_yearly",
    amount: 5900,
    interval: "year",
    nickname: "Pro yearly",
  },
];
const CURRENCY = "eur";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error(
    "STRIPE_SECRET_KEY is missing. Run with --env-file=.env.local.",
  );
  process.exit(1);
}
if (key.startsWith("sk_live") && !process.argv.includes("--live")) {
  console.error("This is a live key. Pass --live to change the live account.");
  process.exit(1);
}

const stripe = new Stripe(key);

async function product() {
  // A list, not a search: search misses what was created a minute ago.
  for await (const item of stripe.products.list({ limit: 100 })) {
    if (item.metadata.app === "rundeloo-pro") {
      console.log(`Product ${item.id} already exists`);
      return item;
    }
  }
  const created = await stripe.products.create({
    name: "Rundeloo Pro",
    description: "AI to prepare your interviews.",
    metadata: { app: "rundeloo-pro" },
  });
  console.log(`Created product ${created.id}`);
  return created;
}

async function price(productId, { lookupKey, amount, interval, nickname }) {
  const { data } = await stripe.prices.list({
    lookup_keys: [lookupKey],
    active: true,
  });
  const current = data[0];
  if (
    current &&
    current.unit_amount === amount &&
    current.currency === CURRENCY &&
    current.recurring?.interval === interval
  ) {
    console.log(`Price ${lookupKey} is up to date (${current.id})`);
    return current;
  }
  // Prices can't change: a new one takes the lookup key; current subscribers keep theirs.
  const created = await stripe.prices.create({
    product: productId,
    currency: CURRENCY,
    unit_amount: amount,
    recurring: { interval },
    tax_behavior: "inclusive",
    nickname,
    lookup_key: lookupKey,
    transfer_lookup_key: true,
  });
  if (current) await stripe.prices.update(current.id, { active: false });
  console.log(`Created price ${lookupKey} (${created.id})`);
  return created;
}

async function portal(productId, prices) {
  const features = {
    customer_update: { enabled: false },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: {
      enabled: true,
      mode: "at_period_end",
      cancellation_reason: {
        enabled: true,
        options: ["too_expensive", "missing_features", "unused", "other"],
      },
    },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "create_prorations",
      products: [{ product: productId, prices: prices.map((item) => item.id) }],
    },
  };
  const { data } = await stripe.billingPortal.configurations.list({
    active: true,
    limit: 20,
  });
  const existing = data.find((item) => item.metadata?.app === "rundeloo");
  if (existing) {
    await stripe.billingPortal.configurations.update(existing.id, { features });
    console.log(`Updated portal configuration ${existing.id}`);
    return;
  }
  const created = await stripe.billingPortal.configurations.create({
    business_profile: { headline: "Rundeloo Pro" },
    features,
    metadata: { app: "rundeloo" },
  });
  console.log(`Created portal configuration ${created.id}`);
}

const pro = await product();
const prices = [];
for (const item of PRICES) prices.push(await price(pro.id, item));
await portal(pro.id, prices);
console.log("Done.");
