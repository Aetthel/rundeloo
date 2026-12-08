import { describe, expect, it } from "vitest";

import {
  CONTENT_MAX,
  noteContentSchema,
  noteLinksSchema,
  noteTitleSchema,
} from "@/lib/validations/note";

const id = "6f1c1f3e-9b1a-4c55-8a6e-2f8d7c9b0a11";

describe("noteTitleSchema", () => {
  it.each([
    ["  Acme prep  ", "Acme prep"],
    ["", null],
    ["   ", null],
  ])("%j → %j", (input, expected) => {
    expect(noteTitleSchema.parse(input)).toBe(expected);
  });

  it("refuses very long titles", () => {
    expect(noteTitleSchema.safeParse("a".repeat(201)).success).toBe(false);
  });
});

describe("noteContentSchema", () => {
  it("accepts a TipTap document with its attributes", () => {
    const doc = { type: "doc", attrs: { moment: "after" }, content: [] };
    expect(noteContentSchema.parse(doc)).toEqual(doc);
  });

  it.each([[{ type: "paragraph" }], [{ content: [] }], ["doc"], [null]])(
    "refuses %j",
    (value) => {
      expect(noteContentSchema.safeParse(value).success).toBe(false);
    },
  );

  it("refuses documents that are too large", () => {
    const text = "a".repeat(CONTENT_MAX);
    const doc = { type: "doc", content: [{ type: "text", text }] };
    expect(noteContentSchema.safeParse(doc).success).toBe(false);
  });
});

describe("noteLinksSchema", () => {
  it("accepts ids or nulls", () => {
    const links = { companyId: id, applicationId: null, interviewId: null };
    expect(noteLinksSchema.parse(links)).toEqual(links);
  });

  it.each([
    [{ companyId: "acme", applicationId: null, interviewId: null }],
    [{ companyId: null, applicationId: null }],
    [{ companyId: null, applicationId: null, interviewId: null, extra: 1 }],
  ])("refuses %j", (links) => {
    expect(noteLinksSchema.safeParse(links).success).toBe(false);
  });
});
