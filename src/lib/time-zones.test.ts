import { describe, expect, it } from "vitest";

import {
  splitTimeZone,
  timeZoneOptions,
  validTimeZone,
} from "@/lib/time-zones";

describe("validTimeZone", () => {
  it.each(["Europe/Madrid", "America/Argentina/Buenos_Aires", "UTC"])(
    "accepts %s",
    (zone) => expect(validTimeZone(zone)).toBe(zone),
  );

  it.each(["", null, undefined, "Mars/Olympus", "+02:00", "<script>"])(
    "rejects %s",
    (zone) => expect(validTimeZone(zone)).toBeNull(),
  );
});

describe("splitTimeZone", () => {
  it.each([
    ["Europe/Madrid", "Madrid", "Europe"],
    ["America/Argentina/Buenos_Aires", "Buenos Aires", "America"],
    ["UTC", "UTC", ""],
  ])("splits %s", (id, city, region) =>
    expect(splitTimeZone(id)).toEqual({ city, region }),
  );
});

describe("timeZoneOptions", () => {
  const offsetIn = (id: string, date: string) =>
    timeZoneOptions("UTC", new Date(date)).find((zone) => zone.id === id)
      ?.offset;

  it("follows summer time", () => {
    expect(offsetIn("Europe/Madrid", "2026-01-15T12:00:00Z")).toBe("GMT+1");
    expect(offsetIn("Europe/Madrid", "2026-07-15T12:00:00Z")).toBe("GMT+2");
  });

  it("includes the current zone once, even if the runtime doesn't list it", () => {
    const now = new Date("2026-01-15T12:00:00Z");
    for (const current of ["US/Pacific", "Europe/Madrid"]) {
      const ids = timeZoneOptions(current, now).map((zone) => zone.id);
      expect(ids.filter((id) => id === current)).toHaveLength(1);
    }
  });
});
