import { describe, expect, it } from "vitest";

import {
  formatPrice,
  isLiveStatus,
  willRenew,
  monthlyEquivalent,
  type SubscriptionDetails,
  storedSubscription,
  subscriptionState,
  yearlySavings,
} from "@/lib/billing";

const eur = (amount: number) => ({ amount, currency: "eur" });
// Intl puts a narrow no-break space before the euro sign in Spanish.
const plain = (text: string) => text.replace(/\s/g, " ");

describe("formatPrice", () => {
  it("follows the language", () => {
    expect(plain(formatPrice(eur(699), "es"))).toBe("6,99 €");
    expect(formatPrice(eur(699), "en")).toBe("€6.99");
  });

  it("drops the decimals of whole amounts", () => {
    expect(plain(formatPrice(eur(5900), "es"))).toBe("59 €");
    expect(formatPrice({ amount: 900, currency: "usd" }, "en")).toBe("$9");
  });
});

describe("yearly prices", () => {
  const prices = { monthly: eur(699), yearly: eur(5900) };

  it("gives the monthly equivalent, rounded down", () => {
    expect(monthlyEquivalent(prices.yearly).amount).toBe(491);
  });

  it("gives the saving in whole percent", () => {
    expect(yearlySavings(prices)).toBe(30);
    expect(yearlySavings({ monthly: eur(500), yearly: eur(7000) })).toBe(0);
    expect(yearlySavings({ monthly: eur(0), yearly: eur(0) })).toBe(0);
  });
});

describe("subscriptionState", () => {
  const base: SubscriptionDetails = {
    status: "active",
    interval: "monthly",
    price: eur(699),
    trialEnd: null,
    periodEnd: 1_800_000_000,
    cancelAt: null,
    cancelAtPeriodEnd: false,
  };
  const at = (seconds: number) => new Date(seconds * 1000);

  it("renews an active plan at the end of the period", () => {
    expect(subscriptionState(base)).toEqual({
      kind: "renews",
      date: at(1_800_000_000),
    });
  });

  it("shows the end of a trial", () => {
    expect(
      subscriptionState({
        ...base,
        status: "trialing",
        trialEnd: 1_790_000_000,
      }),
    ).toEqual({ kind: "trial", date: at(1_790_000_000) });
  });

  it.each([
    [{ cancelAtPeriodEnd: true }, 1_800_000_000],
    [{ cancelAt: 1_795_000_000 }, 1_795_000_000],
    [
      { status: "trialing", trialEnd: 1_790_000_000, cancelAt: 1_790_000_000 },
      1_790_000_000,
    ],
  ])("ends a canceled plan: %o", (change, date) => {
    expect(subscriptionState({ ...base, ...change })).toEqual({
      kind: "ends",
      date: at(date),
    });
  });

  it.each(["past_due", "unpaid", "incomplete"])(
    "asks for a payment when %s",
    (status) => {
      expect(subscriptionState({ ...base, status })).toEqual({
        kind: "pastDue",
      });
    },
  );
});

describe("isLiveStatus", () => {
  it.each([
    ["active", true],
    ["trialing", true],
    ["past_due", true],
    ["unpaid", true],
    ["incomplete", true],
    ["canceled", false],
    ["incomplete_expired", false],
  ])("%s is live: %s", (status, live) => {
    expect(isLiveStatus(status)).toBe(live);
  });
});

describe("storedSubscription", () => {
  const base = {
    status: "active",
    periodEnd: 1_800_000_000,
    cancelAt: null,
    cancelAtPeriodEnd: false,
  };

  it.each([
    ["active", "premium", "active"],
    ["trialing", "premium", "active"],
    ["past_due", "premium", "past_due"],
    ["unpaid", "premium", "past_due"],
    ["incomplete", "premium", "past_due"],
    ["canceled", "free", "canceled"],
    ["incomplete_expired", "free", "canceled"],
  ])("saves %s as %s / %s", (status, plan, stored) => {
    expect(storedSubscription({ ...base, status })).toMatchObject({
      plan,
      status: stored,
    });
  });

  it("saves the period end as a date", () => {
    expect(storedSubscription(base).current_period_end).toBe(
      new Date(1_800_000_000 * 1000).toISOString(),
    );
    expect(
      storedSubscription({ ...base, periodEnd: null }).current_period_end,
    ).toBeNull();
  });

  it.each([
    [{ cancelAtPeriodEnd: true }, true],
    [{ cancelAt: 1_795_000_000 }, true],
    [{}, false],
  ])("marks a scheduled cancellation: %o", (change, ending) => {
    expect(
      storedSubscription({ ...base, ...change }).cancel_at_period_end,
    ).toBe(ending);
  });
});

describe("willRenew", () => {
  const base = { status: "active", cancelAt: null, cancelAtPeriodEnd: false };

  it.each([
    [{}, true],
    [{ status: "trialing" }, true],
    [{ status: "past_due" }, true],
    [{ cancelAtPeriodEnd: true }, false],
    [{ cancelAt: 1_795_000_000 }, false],
    [{ status: "canceled" }, false],
  ])("%o renews: %s", (change, renews) => {
    expect(willRenew({ ...base, ...change })).toBe(renews);
  });
});
