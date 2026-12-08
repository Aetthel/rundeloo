import { describe, expect, it } from "vitest";

import { matchesQuery } from "@/lib/search";

describe("matchesQuery", () => {
  it.each([
    ["Stripe Frontend engineer Technical interview", "", true],
    ["Stripe Frontend engineer Technical interview", "stripe", true],
    ["Stripe Frontend engineer Technical interview", "front STRIPE", true],
    ["Stripe Frontend engineer Technical interview", "stripe backend", false],
    ["Entrevista: Técnica · Revolut", "tecnica revolut", true],
    ["Entrevista: Técnica · Revolut", "  revo  ", true],
  ])("%s matches %j: %s", (text, query, result) => {
    expect(matchesQuery(text, query)).toBe(result);
  });
});
