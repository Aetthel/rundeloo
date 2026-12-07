import { describe, expect, it } from "vitest";

import {
  clashingInterview,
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

describe("clashingInterview", () => {
  const booked = {
    id: "a",
    scheduledAt: "2026-12-09T10:00:00Z",
    status: "scheduled",
  };

  it.each([
    ["at the same time", "2026-12-09T10:00:00Z", "a"],
    ["30 minutes later", "2026-12-09T10:30:00Z", "a"],
    ["59 minutes earlier", "2026-12-09T09:01:00Z", "a"],
    ["exactly an hour later", "2026-12-09T11:00:00Z", null],
    ["exactly an hour earlier", "2026-12-09T09:00:00Z", null],
    ["on another day", "2026-12-10T10:00:00Z", null],
  ])("a new one %s → %s", (_, at, expected) => {
    expect(clashingInterview(at, [booked])?.id ?? null).toBe(expected);
  });

  it("counts done interviews, not cancelled ones", () => {
    const at = "2026-12-09T10:15:00Z";
    expect(
      clashingInterview(at, [{ ...booked, status: "done" }]),
    ).not.toBeNull();
    expect(
      clashingInterview(at, [{ ...booked, status: "cancelled" }]),
    ).toBeNull();
  });

  it("ignores the interview being edited and ones without a date", () => {
    const at = "2026-12-09T10:15:00Z";
    expect(clashingInterview(at, [booked], "a")).toBeNull();
    expect(
      clashingInterview(at, [{ ...booked, scheduledAt: null }]),
    ).toBeNull();
  });
});
