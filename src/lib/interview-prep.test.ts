import { describe, expect, it } from "vitest";

import {
  canMarkDone,
  nextPosition,
  prepProgress,
  questionTypeFor,
} from "@/lib/interview-prep";

describe("questionTypeFor", () => {
  it.each([
    ["hr", "behavioral"],
    ["behavioral", "behavioral"],
    ["technical", "technical"],
    ["system_design", "system_design"],
    [null, null],
  ] as const)("%s → %s", (type, expected) => {
    expect(questionTypeFor(type)).toBe(expected);
  });
});

describe("prepProgress", () => {
  it("counts the items done and rounds the share", () => {
    expect(
      prepProgress([{ done: true }, { done: false }, { done: false }]),
    ).toEqual({ done: 1, total: 3, percent: 33 });
  });

  it("is zero for an empty checklist", () => {
    expect(prepProgress([])).toEqual({ done: 0, total: 0, percent: 0 });
  });
});

describe("canMarkDone", () => {
  const now = new Date("2026-12-14T10:00:00Z");

  it.each([
    ["2026-12-14T09:00:00Z", true],
    ["2026-12-14T10:00:00Z", true],
    ["2026-12-14T11:00:00Z", false],
    [null, true],
  ])("scheduled %s → %s", (at, expected) => {
    expect(canMarkDone(at, now)).toBe(expected);
  });
});

describe("nextPosition", () => {
  it("goes after the highest position, gaps included", () => {
    expect(nextPosition([{ position: 0 }, { position: 4 }])).toBe(5);
  });

  it("starts at 0", () => {
    expect(nextPosition([])).toBe(0);
  });
});
