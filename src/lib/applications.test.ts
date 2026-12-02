import { describe, expect, it } from "vitest";

import { appliedDateAfterMove, nextStepOf } from "@/lib/applications";
import { toIsoDay } from "@/lib/dates";

const now = new Date("2026-11-28T12:00:00Z");
const daysAgo = (days: number) =>
  new Date(now.getTime() - days * 86_400_000).toISOString();

describe("nextStepOf", () => {
  it("asks to send a saved application, by its deadline when there is one", () => {
    expect(
      nextStepOf({ status: "saved", appliedAt: null, deadline: null }, now),
    ).toEqual({ key: "send" });
    expect(
      nextStepOf(
        { status: "saved", appliedAt: null, deadline: "2026-12-04" },
        now,
      ),
    ).toEqual({ key: "sendBy", date: "2026-12-04" });
  });

  it("waits a week after applying, then suggests a follow-up", () => {
    const applied = (days: number) =>
      nextStepOf(
        { status: "applied", appliedAt: daysAgo(days), deadline: null },
        now,
      );
    expect(applied(3)).toEqual({ key: "wait" });
    expect(applied(7)).toEqual({ key: "followUp" });
  });

  it.each([
    ["interview", "prepare"],
    ["offer", "answer"],
    ["on_hold", "reconnect"],
  ])("%s → %s", (status, key) => {
    expect(
      nextStepOf({ status, appliedAt: null, deadline: null }, now),
    ).toEqual({ key });
  });

  it("has nothing to do for a rejected application", () => {
    expect(
      nextStepOf({ status: "rejected", appliedAt: null, deadline: null }, now),
    ).toBeNull();
  });
});

describe("appliedDateAfterMove", () => {
  it.each([
    ["applied", "2026-12-02"],
    ["interview", "2026-12-02"],
    ["offer", "2026-12-02"],
    ["saved", null],
    ["on_hold", null],
    ["rejected", null],
  ])("without a date, %s → %s", (status, expected) => {
    expect(appliedDateAfterMove(status, null, "2026-12-02")).toBe(expected);
  });

  it("keeps the date the user set", () => {
    expect(appliedDateAfterMove("offer", "2026-11-10", "2026-12-02")).toBe(
      "2026-11-10",
    );
  });
});

describe("toIsoDay", () => {
  it("uses the local day, with padding", () => {
    expect(toIsoDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
