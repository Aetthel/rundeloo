import { describe, expect, it } from "vitest";

import { addDays, dayIn, weekOf } from "@/lib/dates";

describe("dayIn", () => {
  it.each([
    ["2026-12-07T23:30:00Z", "UTC", "2026-12-07"],
    ["2026-12-07T23:30:00Z", "Europe/Madrid", "2026-12-08"],
    ["2026-12-07T03:00:00Z", "America/New_York", "2026-12-06"],
  ])("puts %s on the user's own day in %s", (iso, timeZone, day) => {
    expect(dayIn(new Date(iso), timeZone)).toBe(day);
  });
});

describe("addDays", () => {
  it.each([
    ["2026-12-07", 1, "2026-12-08"],
    ["2026-12-31", 1, "2027-01-01"],
    ["2026-03-01", -1, "2026-02-28"],
    ["2026-03-28", 2, "2026-03-30"],
  ])("moves %s by %i days", (day, days, result) => {
    expect(addDays(day, days)).toBe(result);
  });
});

describe("weekOf", () => {
  // 2026-12-07 is a Monday.
  it.each([
    ["2026-12-07", 1, "2026-12-07", "2026-12-13"],
    ["2026-12-13", 1, "2026-12-07", "2026-12-13"],
    ["2026-12-07", 0, "2026-12-06", "2026-12-12"],
    ["2026-12-12", 0, "2026-12-06", "2026-12-12"],
    ["2026-12-13", 0, "2026-12-13", "2026-12-19"],
  ])("week of %s starting on day %i", (day, startsOn, start, end) => {
    expect(weekOf(day, startsOn)).toEqual({ start, end });
  });
});
