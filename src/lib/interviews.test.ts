import { describe, expect, it } from "vitest";

import {
  needsResult,
  nextInterviewAt,
  splitInterviews,
} from "@/lib/interviews";

const now = new Date("2026-12-02T12:00:00Z");
const make = (scheduledAt: string | null, status = "scheduled") => ({
  scheduledAt,
  status,
});
const soon = make("2026-12-04T10:00:00Z");
const later = make("2026-12-09T10:00:00Z");
const missed = make("2026-12-01T10:00:00Z");
const done = make("2026-11-20T10:00:00Z", "done");
const cancelled = make("2026-12-05T10:00:00Z", "cancelled");
const all = [later, done, cancelled, missed, soon];

describe("interviews", () => {
  it("splits upcoming (soonest first) from the rest (newest first)", () => {
    expect(splitInterviews(all, now)).toEqual({
      upcoming: [soon, later],
      past: [cancelled, missed, done],
    });
  });

  it("finds the next one, ignoring cancelled and past ones", () => {
    expect(nextInterviewAt(all, now)).toBe(soon.scheduledAt);
    expect(nextInterviewAt([missed, done, cancelled], now)).toBeNull();
  });

  it("asks for a result only when the date has passed", () => {
    expect(needsResult(missed, now)).toBe(true);
    expect(needsResult(soon, now)).toBe(false);
    expect(needsResult(done, now)).toBe(false);
  });
});
