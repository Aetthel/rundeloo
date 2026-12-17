import { describe, expect, it } from "vitest";

import {
  changePasswordSchema,
  deleteAccountSchema,
  profileSchema,
  timeZoneSchema,
} from "@/lib/validations/account";

const firstError = (result: {
  success: boolean;
  error?: { issues: { message: string }[] };
}) => (result.success ? null : result.error?.issues[0]?.message);

describe("profileSchema", () => {
  const valid = {
    fullName: " Jane Doe ",
    targetRole: "Frontend developer",
    seniority: "junior",
    searchType: "remote",
    targetLocation: "Madrid",
  };

  it("trims text and keeps the choices", () => {
    expect(profileSchema.parse(valid)).toEqual({
      ...valid,
      fullName: "Jane Doe",
    });
  });

  it("stores empty optional fields as null", () => {
    const empty = {
      targetRole: " ",
      seniority: "",
      searchType: "",
      targetLocation: "",
    };
    expect(profileSchema.parse({ ...valid, ...empty })).toEqual({
      fullName: "Jane Doe",
      targetRole: null,
      seniority: null,
      searchType: null,
      targetLocation: null,
    });
  });

  it.each([
    [{ fullName: " " }, "fullNameRequired"],
    [{ fullName: "x".repeat(101) }, "fullNameTooLong"],
    [{ targetRole: "x".repeat(81) }, "fieldTooLong"],
    [{ targetLocation: "x".repeat(121) }, "fieldTooLong"],
  ])("rejects %o", (change, message) => {
    expect(firstError(profileSchema.safeParse({ ...valid, ...change }))).toBe(
      message,
    );
  });

  it("rejects unknown choices and fields", () => {
    for (const change of [{ seniority: "senior" }, { user_id: "other" }]) {
      expect(profileSchema.safeParse({ ...valid, ...change }).success).toBe(
        false,
      );
    }
  });
});

describe("timeZoneSchema", () => {
  it("accepts only zones the runtime knows", () => {
    expect(timeZoneSchema.safeParse("Europe/Madrid").success).toBe(true);
    expect(timeZoneSchema.safeParse("Mars/Olympus").success).toBe(false);
    expect(timeZoneSchema.safeParse(null).success).toBe(false);
  });
});

describe("changePasswordSchema", () => {
  const valid = {
    currentPassword: "old-password",
    password: "new-password",
    confirmPassword: "new-password",
  };

  it.each([
    [{}, null],
    [{ currentPassword: "" }, "passwordRequired"],
    [{ password: "short", confirmPassword: "short" }, "passwordTooShort"],
    [{ confirmPassword: "another-one" }, "passwordsDontMatch"],
  ])("checks %o", (change, message) => {
    expect(
      firstError(changePasswordSchema.safeParse({ ...valid, ...change })),
    ).toBe(message);
  });
});

describe("deleteAccountSchema", () => {
  const check = (confirmation: string, currentPassword = "my-password") =>
    firstError(
      deleteAccountSchema.safeParse({ confirmation, currentPassword }),
    );

  it.each(["DELETE", " delete ", "BORRAR"])("accepts %s", (word) =>
    expect(check(word)).toBeNull(),
  );

  it.each(["", "yes", "DELETE ME"])("rejects %s", (word) =>
    expect(check(word)).toBe("deleteWordMismatch"),
  );

  it("needs the password", () =>
    expect(check("DELETE", "")).toBe("passwordRequired"));
});
