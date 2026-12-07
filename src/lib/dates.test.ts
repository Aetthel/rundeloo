import { describe, expect, it } from "vitest";

import { addDays, dayIn, noonIn, weekOf } from "@/lib/dates";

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

describe("noonIn", () => {
  it.each([
    ["UTC", "2026-12-12T12:00:00.000Z"],
    ["Europe/Madrid", "2026-12-12T11:00:00.000Z"],
    ["America/Los_Angeles", "2026-12-12T20:00:00.000Z"],
    ["Pacific/Auckland", "2026-12-11T23:00:00.000Z"],
    ["Pacific/Kiritimati", "2026-12-11T22:00:00.000Z"],
  ])("noon in %s", (zone, expected) => {
    expect(noonIn("2026-12-12", zone)).toBe(expected);
  });

  it.each(["UTC", "Europe/Madrid", "Pacific/Kiritimati", "Pacific/Pago_Pago"])(
    "stays on the same day in %s",
    (zone) => {
      expect(dayIn(new Date(noonIn("2026-12-12", zone)), zone)).toBe(
        "2026-12-12",
      );
    },
  );
});
