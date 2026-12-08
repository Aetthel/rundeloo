import type { Json } from "@/types/database";

/** Longest short note of an interview. */
export const INTERVIEW_NOTE_MAX = 300;

/** Before: what will be covered. After: what was covered. */
export const NOTE_MOMENTS = ["before", "after"] as const;
export type NoteMoment = (typeof NOTE_MOMENTS)[number];
export type InterviewNotes = Record<NoteMoment, string>;

/**
 * Document saved in `notes.content`. The moment travels in the document's
 * attributes, so no extra column is needed and the notes editor must keep it.
 */
export function interviewNoteDoc(moment: NoteMoment, text: string): Json {
  return {
    type: "doc",
    attrs: { moment },
    content: text
      .split("\n")
      .map((line) =>
        line
          ? { type: "paragraph", content: [{ type: "text", text: line }] }
          : { type: "paragraph" },
      ),
  };
}

const isObject = (value: unknown): value is { [key: string]: unknown } =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function textOf(node: unknown): string {
  if (!isObject(node)) return "";
  if (typeof node.text === "string") return node.text;
  return Array.isArray(node.content) ? node.content.map(textOf).join("") : "";
}

/** True for the short note of that moment. */
export function isNoteOf(content: unknown, moment: NoteMoment): boolean {
  return (
    isObject(content) &&
    isObject(content.attrs) &&
    content.attrs.moment === moment
  );
}

/**
 * True when a short note is still plain text the Interviews tab can edit:
 * paragraphs of unformatted text within the length limit. Once it gets
 * formatting in the notes editor, it is edited there only.
 */
export function isPlainNote(content: unknown): boolean {
  if (!isObject(content) || !Array.isArray(content.content)) return false;
  const plain = content.content.every(
    (block) =>
      isObject(block) &&
      block.type === "paragraph" &&
      (block.content === undefined ||
        (Array.isArray(block.content) &&
          block.content.every(
            (inline) =>
              isObject(inline) &&
              inline.type === "text" &&
              (inline.marks === undefined ||
                (Array.isArray(inline.marks) && inline.marks.length === 0)),
          ))),
  );
  return (
    plain &&
    content.content.map(textOf).join("\n").trim().length <= INTERVIEW_NOTE_MAX
  );
}

/** Ids of the short notes of an interview that are edited in Notes only. */
export function formattedInterviewNotes(
  rows: { id: string; content: unknown }[],
): Partial<Record<NoteMoment, string>> {
  const ids: Partial<Record<NoteMoment, string>> = {};
  for (const { id, content } of rows) {
    const moment = NOTE_MOMENTS.find((value) => isNoteOf(content, value));
    if (moment && !isPlainNote(content)) ids[moment] = id;
  }
  return ids;
}

/** True for the short note of an interview, whichever its moment. */
export function isInterviewNote(content: unknown): boolean {
  return NOTE_MOMENTS.some((moment) => isNoteOf(content, moment));
}

/** Both notes of an interview from its rows; other notes are ignored. */
export function readInterviewNotes(
  rows: { content: unknown }[],
): InterviewNotes {
  const notes: InterviewNotes = { before: "", after: "" };
  for (const { content } of rows) {
    const moment = NOTE_MOMENTS.find((value) => isNoteOf(content, value));
    if (!moment || !isObject(content) || !Array.isArray(content.content)) {
      continue;
    }
    notes[moment] = content.content.map(textOf).join("\n");
  }
  return notes;
}
