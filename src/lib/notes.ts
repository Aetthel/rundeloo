import type { Json } from "@/types/database";

/** Characters of a note shown under its title in the list. */
export const EXCERPT_LENGTH = 140;

/** Longest note title. */
export const TITLE_MAX = 200;

/** An empty TipTap document. */
export const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };

const isObject = (value: unknown): value is { [key: string]: unknown } =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Block nodes whose text stands on its own line. */
const BLOCKS = new Set([
  "paragraph",
  "heading",
  "codeBlock",
  "listItem",
  "taskItem",
  "blockquote",
]);

function collect(node: unknown, lines: string[], line: string[]): void {
  if (!isObject(node)) return;
  if (typeof node.text === "string") {
    line.push(node.text);
    return;
  }
  if (node.type === "hardBreak") {
    line.push(" ");
    return;
  }
  const block = typeof node.type === "string" && BLOCKS.has(node.type);
  const own: string[] = block ? [] : line;
  if (Array.isArray(node.content)) {
    for (const child of node.content) collect(child, lines, own);
  }
  if (block && own.length) lines.push(own.join(""));
}

/** Plain text of a TipTap document, one line per block. */
export function noteText(content: unknown): string {
  const lines: string[] = [];
  const rest: string[] = [];
  collect(content, lines, rest);
  if (rest.length) lines.push(rest.join(""));
  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

/** First characters of a note, on one line, cut at a word. */
export function noteExcerpt(
  content: unknown,
  length: number = EXCERPT_LENGTH,
): string {
  const text = noteText(content).replace(/\s+/g, " ").trim();
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  const space = cut.lastIndexOf(" ");
  return `${(space > length * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/**
 * Document to save from the editor. The editor drops attributes of the
 * root node, but the short notes of an interview keep their moment there
 * (src/lib/interview-notes.ts): carry them over from the saved document.
 */
export function withDocAttrs(previous: unknown, next: Json): Json {
  if (!isObject(previous) || !isObject(previous.attrs) || !isObject(next)) {
    return next;
  }
  return { ...next, attrs: { ...previous.attrs } } as Json;
}

/**
 * What a note is linked to. Always a chain: an interview belongs to the
 * application, which belongs to the company.
 */
export type NoteLinks = {
  companyId: string | null;
  applicationId: string | null;
  interviewId: string | null;
};

export const NO_LINKS: NoteLinks = {
  companyId: null,
  applicationId: null,
  interviewId: null,
};

/** The user's companies, applications and interviews, to link notes to. */
export type LinkCatalog = {
  applications: { id: string; companyId: string }[];
  interviews: { id: string; applicationId: string }[];
};

export type LinkLevel = "company" | "application" | "interview";

/**
 * Fills in the application and company an interview or application belongs
 * to. Short notes of an interview are saved with only the interview.
 */
export function completeLinks(
  links: NoteLinks,
  catalog: LinkCatalog,
): NoteLinks {
  const interview = links.interviewId
    ? catalog.interviews.find((item) => item.id === links.interviewId)
    : undefined;
  const applicationId = links.applicationId ?? interview?.applicationId ?? null;
  const application = applicationId
    ? catalog.applications.find((item) => item.id === applicationId)
    : undefined;
  return {
    companyId: links.companyId ?? application?.companyId ?? null,
    applicationId,
    interviewId: links.interviewId,
  };
}

/**
 * Links after picking a target: an interview brings its application and
 * company, an application its company. Picking a company keeps the
 * application and interview only if they belong to it. Null when the target
 * is unknown.
 */
export function linkTo(
  current: NoteLinks,
  level: LinkLevel,
  id: string,
  catalog: LinkCatalog,
): NoteLinks | null {
  if (level === "interview") {
    const interview = catalog.interviews.find((item) => item.id === id);
    if (!interview) return null;
    const app = linkTo(
      current,
      "application",
      interview.applicationId,
      catalog,
    );
    return app && { ...app, interviewId: id };
  }
  if (level === "application") {
    const application = catalog.applications.find((item) => item.id === id);
    if (!application) return null;
    return {
      companyId: application.companyId,
      applicationId: id,
      interviewId: current.applicationId === id ? current.interviewId : null,
    };
  }
  const keepApplication =
    current.applicationId !== null &&
    catalog.applications.some(
      (item) => item.id === current.applicationId && item.companyId === id,
    );
  return {
    companyId: id,
    applicationId: keepApplication ? current.applicationId : null,
    interviewId: keepApplication ? current.interviewId : null,
  };
}

/** Links after removing one: everything below it goes too. */
export function unlink(current: NoteLinks, level: LinkLevel): NoteLinks {
  if (level === "company") return NO_LINKS;
  if (level === "application") {
    return { ...current, applicationId: null, interviewId: null };
  }
  return { ...current, interviewId: null };
}

/** True when the links form a valid chain for this catalog. */
export function linksAreConsistent(
  links: NoteLinks,
  catalog: LinkCatalog,
): boolean {
  if (links.interviewId) {
    const interview = catalog.interviews.find(
      (item) => item.id === links.interviewId,
    );
    if (!interview || interview.applicationId !== links.applicationId) {
      return false;
    }
  }
  if (links.applicationId) {
    const application = catalog.applications.find(
      (item) => item.id === links.applicationId,
    );
    if (!application || application.companyId !== links.companyId) {
      return false;
    }
  }
  return true;
}

/**
 * True when a note belongs to that company or application, directly or
 * through what it's linked to (an interview of the application, an
 * application of the company).
 */
export function isLinkedTo(
  links: NoteLinks,
  level: "company" | "application",
  id: string,
  catalog: LinkCatalog,
): boolean {
  const chain = completeLinks(links, catalog);
  return (level === "company" ? chain.companyId : chain.applicationId) === id;
}
