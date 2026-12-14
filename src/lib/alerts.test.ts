import { describe, expect, it } from "vitest";

import {
  type AlertRow,
  type AlertSource,
  alertItems,
  badgeCount,
  daysFromToday,
  groupAlerts,
  snoozedUntil,
} from "@/lib/alerts";

const TZ = "Europe/Madrid";
const now = new Date("2026-12-14T10:00:00Z");

const source = (
  status: AlertSource["app"]["status"],
  alerts: AlertRow[] = [],
  appliedAt: string | null = "2026-12-01",
): AlertSource => ({
  app: {
    id: "app-1",
    roleTitle: "Frontend developer",
    status,
    appliedAt,
    company: { id: "co-1", name: "Acme", logo: null },
  },
  alerts,
});

const row = (fields: Partial<AlertRow> = {}): AlertRow => ({
  id: "row-1",
  type: "custom",
  message: "Send the portfolio",
  dueAt: "2026-12-14T11:00:00Z",
  status: "pending",
  ...fields,
});

describe("alertItems", () => {
  it("adds the automatic follow-up a week after applying, at noon", () => {
    const [item] = alertItems([source("applied")], TZ);
    expect(item).toMatchObject({
      id: "auto-app-1",
      type: "follow_up",
      automatic: true,
      status: "pending",
      dueAt: "2026-12-08T11:00:00.000Z",
    });
  });

  it.each([
    ["interview", "2026-12-01"],
    ["saved", null],
    ["applied", null],
  ] as const)("no automatic follow-up when %s / applied %s", (status, at) => {
    expect(alertItems([source(status, [], at)], TZ)).toEqual([]);
  });

  it("a follow-up row replaces the automatic one, even when done", () => {
    const items = alertItems(
      [source("applied", [row({ type: "follow_up", status: "done" })])],
      TZ,
    );
    expect(items.map((item) => item.id)).toEqual(["row-1"]);
  });

  it("other alert types keep the automatic follow-up", () => {
    const items = alertItems([source("applied", [row()])], TZ);
    expect(items.map((item) => item.id)).toEqual(["row-1", "auto-app-1"]);
  });
});

describe("groupAlerts", () => {
  const items = alertItems(
    [
      source("interview", [
        row({ id: "old", dueAt: "2026-12-10T11:00:00Z" }),
        row({ id: "today", dueAt: "2026-12-14T20:00:00Z" }),
        // 23:30 UTC on the 14th is already the 15th in Madrid.
        row({ id: "tomorrow", dueAt: "2026-12-14T23:30:00Z" }),
        row({ id: "undated", dueAt: null }),
        row({ id: "done", status: "done" }),
        row({ id: "gone", status: "dismissed" }),
      ]),
    ],
    TZ,
  );

  it("splits pending alerts by the user's day", () => {
    const groups = groupAlerts(items, now, TZ);
    expect(groups.overdue.map((item) => item.id)).toEqual(["old"]);
    expect(groups.today.map((item) => item.id)).toEqual(["undated", "today"]);
    expect(groups.upcoming.map((item) => item.id)).toEqual(["tomorrow"]);
    expect(groups.done.map((item) => item.id)).toEqual(["done"]);
  });

  it("counts overdue and today for the badge", () => {
    expect(badgeCount(items, now, TZ)).toBe(3);
  });
});

describe("snoozedUntil", () => {
  it.each([
    [1, "2026-12-15T11:00:00.000Z"],
    [3, "2026-12-17T11:00:00.000Z"],
    [7, "2026-12-21T11:00:00.000Z"],
  ] as const)("%i days → noon that day", (days, expected) => {
    expect(snoozedUntil(days, now, TZ)).toBe(expected);
  });
});

describe("daysFromToday", () => {
  it.each([
    ["2026-12-11T11:00:00Z", -3],
    ["2026-12-14T22:00:00Z", 0],
    ["2026-12-14T23:30:00Z", 1],
  ])("%s → %i", (at, expected) => {
    expect(daysFromToday(at, now, TZ)).toBe(expected);
  });
});
