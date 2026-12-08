import { describe, expect, it } from "vitest";

import {
  interviewNoteDoc,
  isInterviewNote,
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
