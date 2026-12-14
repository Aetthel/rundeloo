import { describe, expect, it } from "vitest";

import {
  checklistLabelSchema,
  interviewLogSchema,
  interviewSchema,
} from "@/lib/validations/interview";

const valid = {
  type: "technical",
  format: "video",
  status: "scheduled",
  date: "2026-12-04",
  time: "10:00",
  scheduledAt: "2026-12-04T09:00:00.000Z",
  interviewer: " Elena Popescu ",
};

describe("interviewSchema", () => {
  it("keeps the exact moment and tidies the interviewer", () => {
    expect(interviewSchema.parse(valid)).toEqual({
      type: "technical",
      format: "video",
      status: "scheduled",
      scheduledAt: "2026-12-04T09:00:00.000Z",
      interviewer: "Elena Popescu",
    });
  });

  it("allows an unknown interviewer", () => {
    expect(
      interviewSchema.parse({ ...valid, interviewer: "" }).interviewer,
    ).toBeNull();
  });

  it("reports every missing field at once", () => {
    const result = interviewSchema.safeParse({
      type: "",
      format: "",
      status: "scheduled",
      date: "",
      time: "",
      scheduledAt: "",
      interviewer: "",
    });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "typeRequired",
      "formatRequired",
      "dateRequired",
      "timeRequired",
    ]);
  });

  it("rejects a day and time that make no real moment", () => {
    expect(
      interviewSchema.safeParse({ ...valid, scheduledAt: "" }).success,
    ).toBe(false);
  });
});

describe("checklistLabelSchema", () => {
  it.each([
    ["  Review hooks ", true],
    ["   ", false],
    ["x".repeat(121), false],
  ])("%s → valid %s", (label, ok) => {
    expect(checklistLabelSchema.safeParse(label).success).toBe(ok);
  });
});

describe("interviewLogSchema", () => {
  const log = {
    status: "done",
    questions: " Tell me about a conflict ",
    answers: "",
    improvements: "",
    applicationStatus: "",
    thankYou: "on",
  };

  it("tidies the text, keeps the status and reads the checkbox", () => {
    expect(interviewLogSchema.parse(log)).toEqual({
      status: "done",
      questions: "Tell me about a conflict",
      answers: null,
      improvements: null,
      applicationStatus: null,
      thankYou: true,
    });
  });

  it("accepts a pipeline status and an unticked checkbox", () => {
    const parsed = interviewLogSchema.parse({
      ...log,
      applicationStatus: "offer",
      thankYou: "",
    });
    expect(parsed.applicationStatus).toBe("offer");
    expect(parsed.thankYou).toBe(false);
  });

  it.each([
    ["status", "scheduled"],
    ["applicationStatus", "hired"],
    ["questions", "x".repeat(4001)],
  ])("rejects %s = %s", (field, value) => {
    expect(
      interviewLogSchema.safeParse({ ...log, [field]: value }).success,
    ).toBe(false);
  });
});
