import { describe, expect, it } from "vitest";

import {
  groupInterviews,
  nextInterviewAt,
  statusAfterInterview,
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
const doneLater = make("2026-11-25T10:00:00Z", "done");
const cancelled = make("2026-12-05T10:00:00Z", "cancelled");
const all = [later, done, cancelled, missed, soon, doneLater];

describe("interviews", () => {
  it("groups them by what is left to do", () => {
    expect(groupInterviews(all, now)).toEqual({
      toConfirm: [missed],
      upcoming: [soon, later],
      done: [doneLater, done],
      cancelled: [cancelled],
    });
  });

  it("finds the next one, ignoring cancelled and past ones", () => {
    expect(nextInterviewAt(all, now)).toBe(soon.scheduledAt);
    expect(nextInterviewAt([missed, done, cancelled], now)).toBeNull();
  });
});

describe("statusAfterInterview", () => {
  it.each([
    ["saved", "scheduled", "interview"],
    ["applied", "scheduled", "interview"],
    ["applied", "done", "interview"],
    ["applied", "cancelled", null],
    ["interview", "scheduled", null],
    ["offer", "scheduled", null],
    ["on_hold", "scheduled", null],
    ["rejected", "scheduled", null],
  ] as const)("%s with a %s interview → %s", (current, interview, expected) => {
    expect(statusAfterInterview(current, interview)).toBe(expected);
  });
});
