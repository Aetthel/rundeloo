import { describe, expect, it } from "vitest";

import {
  interviewNoteDoc,
  formattedInterviewNotes,
  isInterviewNote,
  isPlainNote,
  readInterviewNotes,
} from "@/lib/interview-notes";
import { interviewNoteSchema } from "@/lib/validations/interview";

describe("interview notes", () => {
  it("reads back what it saves, line breaks included", () => {
    const before = "Ask about the team\n\nReview React";
    expect(
      readInterviewNotes([
        { content: interviewNoteDoc("after", "Went well") },
        { content: interviewNoteDoc("before", before) },
      ]),
    ).toEqual({ before, after: "Went well" });
  });

  it("ignores notes that are not one of the two", () => {
    expect(
      readInterviewNotes([
        { content: null },
        { content: "text" },
        { content: { type: "doc", content: [] } },
        { content: { type: "doc", attrs: { moment: "later" }, content: [] } },
      ]),
    ).toEqual({ before: "", after: "" });
  });
});

describe("interviewNoteSchema", () => {
  it("allows 300 characters, not 301, after trimming", () => {
    expect(interviewNoteSchema.parse(` ${"x".repeat(300)} `)).toHaveLength(300);
    const result = interviewNoteSchema.safeParse("x".repeat(301));
    expect(result.error?.issues[0]?.message).toBe("noteTooLong");
  });
});

describe("isInterviewNote", () => {
  it.each([
    [interviewNoteDoc("before", "a"), true],
    [interviewNoteDoc("after", "a"), true],
    [{ type: "doc", content: [] }, false],
    [{ type: "doc", attrs: { moment: "later" }, content: [] }, false],
    [null, false],
  ])(
    "tells the short note of an interview from other notes",
    (doc, expected) => {
      expect(isInterviewNote(doc)).toBe(expected);
    },
  );
});

describe("isPlainNote", () => {
  const doc = (content: unknown[]) => ({
    type: "doc",
    attrs: { moment: "before" },
    content,
  });
  const text = (value: string, marks?: unknown[]) => ({
    type: "text",
    text: value,
    ...(marks && { marks }),
  });

  it.each([
    [
      "what the Interviews tab saves",
      interviewNoteDoc("before", "a\n\nb"),
      true,
    ],
    ["empty paragraphs", doc([{ type: "paragraph" }]), true],
    [
      "text without marks",
      doc([{ type: "paragraph", content: [text("a", [])] }]),
      true,
    ],
    ["a heading", doc([{ type: "heading", content: [text("a")] }]), false],
    ["a checklist", doc([{ type: "taskList", content: [] }]), false],
    [
      "bold text",
      doc([{ type: "paragraph", content: [text("a", [{ type: "bold" }])] }]),
      false,
    ],
    [
      "a hard break",
      doc([{ type: "paragraph", content: [{ type: "hardBreak" }] }]),
      false,
    ],
    ["text over the limit", interviewNoteDoc("before", "a".repeat(301)), false],
    ["no document", null, false],
  ])("%s → %s", (_, content, expected) => {
    expect(isPlainNote(content)).toBe(expected);
  });
});

describe("formattedInterviewNotes", () => {
  it("lists the short notes edited in Notes only, by moment", () => {
    const rich = {
      type: "doc",
      attrs: { moment: "after" },
      content: [{ type: "heading", content: [{ type: "text", text: "a" }] }],
    };
    expect(
      formattedInterviewNotes([
        { id: "plain", content: interviewNoteDoc("before", "a") },
        { id: "rich", content: rich },
        { id: "other", content: { type: "doc", content: [] } },
      ]),
    ).toEqual({ after: "rich" });
  });
});
