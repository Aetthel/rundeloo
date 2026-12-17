import { describe, expect, it } from "vitest";

import { isRecentRecovery } from "@/lib/auth-methods";

describe("isRecentRecovery", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  const ago = (minutes: number) => now.getTime() / 1000 - minutes * 60;

  it("accepts a recovery link opened less than an hour ago", () => {
    expect(
      isRecentRecovery([{ method: "recovery", timestamp: ago(5) }], now),
    ).toBe(true);
  });

  it.each([
    [[{ method: "recovery", timestamp: ago(61) }]],
    [[{ method: "password", timestamp: ago(1) }]],
    [["recovery"]],
    [[null]],
    [[]],
    [undefined],
  ])("rejects %o", (amr) => {
    expect(isRecentRecovery(amr, now)).toBe(false);
  });
});
