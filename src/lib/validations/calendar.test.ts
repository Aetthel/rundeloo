import { describe, expect, it } from "vitest";

import { deadlineSchema, followUpSchema } from "@/lib/validations/calendar";

const id = "8f9b2c1e-4a6d-4f3b-9c2a-1d2e3f4a5b6c";

describe("followUpSchema", () => {
  it("accepts an application, a day and an optional note", () => {
    expect(
      followUpSchema.parse({ applicationId: id, day: "2026-12-09", note: " " }),
    ).toEqual({ applicationId: id, day: "2026-12-09", note: "" });
  });

  it.each([
    [{ applicationId: "", day: "2026-12-09", note: "" }, "applicationRequired"],
    [{ applicationId: id, day: "2026-02-30", note: "" }, "invalidDate"],
    [
      { applicationId: id, day: "2026-12-09", note: "x".repeat(201) },
      "tooLong",
    ],
  ])("rejects %o with %s", (input, message) => {
    const result = followUpSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(message);
  });
});

describe("deadlineSchema", () => {
  it("needs an application and a real day", () => {
    expect(
      deadlineSchema.safeParse({ applicationId: id, day: "2026-12-09" })
        .success,
    ).toBe(true);
    expect(
      deadlineSchema.safeParse({ applicationId: id, day: "tomorrow" }).success,
    ).toBe(false);
  });
});
