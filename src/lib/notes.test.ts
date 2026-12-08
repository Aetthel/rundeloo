import { describe, expect, it } from "vitest";

import { interviewNoteDoc } from "@/lib/interview-notes";
import {
  type LinkCatalog,
  completeLinks,
  isLinkedTo,
  linksAreConsistent,
  linkTo,
  NO_LINKS,
  noteExcerpt,
  notePreview,
  noteText,
  unlink,
  withDocAttrs,
} from "@/lib/notes";

const paragraph = (text: string) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});

const doc = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "Acme" }],
    },
    paragraph("Ask about the team."),
    {
      type: "bulletList",
      content: [
        { type: "listItem", content: [paragraph("Salary")] },
        { type: "listItem", content: [paragraph("Remote days")] },
      ],
    },
    {
      type: "taskList",
      content: [
        {
          type: "taskItem",
          attrs: { checked: true },
          content: [paragraph("Send CV")],
        },
      ],
    },
    { type: "paragraph" },
  ],
};

describe("noteText", () => {
  it("puts every block on its own line and skips empty ones", () => {
    expect(noteText(doc)).toBe(
      "Acme\nAsk about the team.\nSalary\nRemote days\nSend CV",
    );
  });

  it.each([null, undefined, "text", 3, {}, { type: "doc" }])(
    "returns nothing for %j",
    (content) => {
      expect(noteText(content)).toBe("");
    },
  );

  it("reads the short notes of an interview", () => {
    expect(noteText(interviewNoteDoc("before", "Line one\n\nLine two"))).toBe(
      "Line one\nLine two",
    );
  });
});

describe("noteExcerpt", () => {
  it("joins the lines of a short note", () => {
    expect(noteExcerpt(doc)).toBe(
      "Acme Ask about the team. Salary Remote days Send CV",
    );
  });

  it("cuts long notes at a word with an ellipsis", () => {
    const long = { type: "doc", content: [paragraph("word ".repeat(60))] };
    const excerpt = noteExcerpt(long, 30);
    expect(excerpt).toBe("word word word word word word…");
    expect(excerpt.length).toBeLessThanOrEqual(31);
  });
});

describe("withDocAttrs", () => {
  const saved = interviewNoteDoc("after", "Went well");
  const edited = { type: "doc", content: [paragraph("Went very well")] };

  it("keeps the moment of an interview's short note", () => {
    expect(withDocAttrs(saved, edited)).toEqual({
      ...edited,
      attrs: { moment: "after" },
    });
  });

  it("leaves other notes as the editor sent them", () => {
    expect(withDocAttrs(doc, edited)).toBe(edited);
    expect(withDocAttrs(null, edited)).toBe(edited);
  });
});

describe("links", () => {
  const catalog: LinkCatalog = {
    applications: [
      { id: "app-a1", companyId: "acme" },
      { id: "app-a2", companyId: "acme" },
      { id: "app-b1", companyId: "beta" },
    ],
    interviews: [
      { id: "int-a1", applicationId: "app-a1" },
      { id: "int-b1", applicationId: "app-b1" },
    ],
  };
  const full = {
    companyId: "acme",
    applicationId: "app-a1",
    interviewId: "int-a1",
  };

  it("completes the chain of a note saved with only an interview", () => {
    const short = { ...NO_LINKS, interviewId: "int-a1" };
    expect(completeLinks(short, catalog)).toEqual(full);
    expect(linksAreConsistent(completeLinks(short, catalog), catalog)).toBe(
      true,
    );
  });

  it("keeps the interview when a completed short note links to its company", () => {
    const short = completeLinks(
      { ...NO_LINKS, interviewId: "int-a1" },
      catalog,
    );
    expect(linkTo(short, "company", "acme", catalog)).toEqual(full);
  });

  it("leaves complete or empty links as they are", () => {
    expect(completeLinks(full, catalog)).toEqual(full);
    expect(completeLinks(NO_LINKS, catalog)).toEqual(NO_LINKS);
  });

  it.each([
    [
      "a company note",
      { ...NO_LINKS, companyId: "acme" },
      "company",
      "acme",
      true,
    ],
    [
      "an application note, by its company",
      { companyId: "acme", applicationId: "app-a1", interviewId: null },
      "company",
      "acme",
      true,
    ],
    [
      "an interview short note, by its company",
      { ...NO_LINKS, interviewId: "int-a1" },
      "company",
      "acme",
      true,
    ],
    [
      "an interview short note, by its application",
      { ...NO_LINKS, interviewId: "int-a1" },
      "application",
      "app-a1",
      true,
    ],
    [
      "a company note, by an application",
      { ...NO_LINKS, companyId: "acme" },
      "application",
      "app-a1",
      false,
    ],
    [
      "another company's note",
      { ...NO_LINKS, companyId: "beta" },
      "company",
      "acme",
      false,
    ],
    ["an unlinked note", NO_LINKS, "company", "acme", false],
  ] as const)("isLinkedTo: %s → %s", (_, links, level, id, expected) => {
    expect(isLinkedTo(links, level, id, catalog)).toBe(expected);
  });

  it("brings the application and company of an interview", () => {
    expect(linkTo(NO_LINKS, "interview", "int-b1", catalog)).toEqual({
      companyId: "beta",
      applicationId: "app-b1",
      interviewId: "int-b1",
    });
  });

  it("brings the company of an application and drops another's interview", () => {
    expect(linkTo(full, "application", "app-a2", catalog)).toEqual({
      companyId: "acme",
      applicationId: "app-a2",
      interviewId: null,
    });
    expect(linkTo(full, "application", "app-a1", catalog)).toEqual(full);
  });

  it("keeps the application when picking its own company", () => {
    expect(linkTo(full, "company", "acme", catalog)).toEqual(full);
    expect(linkTo(full, "company", "beta", catalog)).toEqual({
      companyId: "beta",
      applicationId: null,
      interviewId: null,
    });
  });

  it("refuses unknown targets", () => {
    expect(linkTo(NO_LINKS, "interview", "nope", catalog)).toBeNull();
    expect(linkTo(NO_LINKS, "application", "nope", catalog)).toBeNull();
  });

  it.each([
    ["company", NO_LINKS],
    [
      "application",
      { companyId: "acme", applicationId: null, interviewId: null },
    ],
    ["interview", { ...full, interviewId: null }],
  ] as const)(
    "removing the %s removes what hangs from it",
    (level, expected) => {
      expect(unlink(full, level)).toEqual(expected);
    },
  );

  it.each([
    [NO_LINKS, true],
    [full, true],
    [{ companyId: "acme", applicationId: null, interviewId: null }, true],
    [{ companyId: "beta", applicationId: "app-a1", interviewId: null }, false],
    [
      { companyId: "acme", applicationId: "app-a2", interviewId: "int-a1" },
      false,
    ],
    [{ companyId: null, applicationId: "app-a1", interviewId: null }, false],
    [{ companyId: "acme", applicationId: "nope", interviewId: null }, false],
  ])("%j consistent → %s", (links, expected) => {
    expect(linksAreConsistent(links, catalog)).toBe(expected);
  });
});

describe("notePreview", () => {
  const text = (value: string) => ({ type: "text", text: value });
  const para = (value: string) => ({
    type: "paragraph",
    content: [text(value)],
  });
  const item = (
    type: string,
    value: string,
    attrs?: object,
    nested?: object,
  ) => ({
    type,
    ...(attrs && { attrs }),
    content: [para(value), ...(nested ? [nested] : [])],
  });

  it("keeps headings, text, lists and the checklist in order", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [text("Plan")] },
        para("Intro"),
        { type: "paragraph" },
        {
          type: "bulletList",
          content: [
            item("listItem", "React", undefined, {
              type: "bulletList",
              content: [item("listItem", "Hooks")],
            }),
          ],
        },
        {
          type: "orderedList",
          content: [item("listItem", "One"), item("listItem", "Two")],
        },
        {
          type: "taskList",
          content: [
            item("taskItem", "Read the offer", { checked: true }),
            item("taskItem", "Ask about the team", { checked: false }),
          ],
        },
      ],
    };
    expect(notePreview(doc)).toEqual([
      { kind: "heading", text: "Plan" },
      { kind: "text", text: "Intro" },
      { kind: "bullet", text: "React", depth: 0 },
      { kind: "bullet", text: "Hooks", depth: 1 },
      { kind: "number", text: "One", depth: 0, number: 1 },
      { kind: "number", text: "Two", depth: 0, number: 2 },
      { kind: "task", text: "Read the offer", depth: 0, checked: true },
      { kind: "task", text: "Ask about the team", depth: 0, checked: false },
    ]);
  });

  it("stops at the lines a sticky note has room for", () => {
    const doc = {
      type: "doc",
      content: Array.from({ length: 20 }, (_, i) => para(`Line ${i}`)),
    };
    expect(notePreview(doc, 3).map((block) => block.text)).toEqual([
      "Line 0",
      "Line 1",
      "Line 2",
    ]);
  });

  it("shows quotes, the first line of code and dividers", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "blockquote", content: [para("Be specific")] },
        { type: "codeBlock", content: [text("const a = 1;\nconst b = 2;")] },
        { type: "horizontalRule" },
      ],
    };
    expect(notePreview(doc)).toEqual([
      { kind: "quote", text: "Be specific" },
      { kind: "code", text: "const a = 1;" },
      { kind: "divider", text: "" },
    ]);
  });

  it("is empty for an empty or broken document", () => {
    expect(
      notePreview({ type: "doc", content: [{ type: "paragraph" }] }),
    ).toEqual([]);
    expect(notePreview(null)).toEqual([]);
  });
});
