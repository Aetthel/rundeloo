import { describe, expect, it } from "vitest";

import {
  alertChangeSchema,
  alertRefSchema,
  alertRefsSchema,
} from "@/lib/validations/alert";

const ID = "00000000-0000-4000-8000-000000000001";

describe("alertRefSchema", () => {
  it.each([
    [{ id: ID }, true],
    [{ applicationId: ID }, true],
    [{ id: "auto-x" }, false],
    [{ id: ID, applicationId: ID }, false],
    [{}, false],
  ])("%j → valid %s", (ref, ok) => {
    expect(alertRefSchema.safeParse(ref).success).toBe(ok);
  });
});

describe("alertChangeSchema", () => {
  it.each([
    [{ kind: "done" }, true],
    [{ kind: "dismiss" }, true],
    [{ kind: "reopen" }, true],
    [{ kind: "snooze", days: 3 }, true],
    [{ kind: "snooze", days: 2 }, false],
    [{ kind: "snooze" }, false],
    [{ kind: "delete" }, false],
  ])("%j → valid %s", (change, ok) => {
    expect(alertChangeSchema.safeParse(change).success).toBe(ok);
  });
});

describe("alertRefsSchema", () => {
  it("needs at least one and at most 100", () => {
    expect(alertRefsSchema.safeParse([]).success).toBe(false);
    expect(alertRefsSchema.safeParse([{ id: ID }]).success).toBe(true);
    expect(alertRefsSchema.safeParse(Array(101).fill({ id: ID })).success).toBe(
      false,
    );
  });
});
