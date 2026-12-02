import { describe, expect, it } from "vitest";

import { interviewSchema } from "@/lib/validations/interview";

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
