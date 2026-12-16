import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { CHECKLIST_LABEL_MAX } from "@/lib/interview-prep";
import {
  applicationFolders,
  type BankQuestion,
  byDifficulty,
  DIFFICULTIES,
  filterQuestions,
  foldersFor,
  isInChecklist,
  localizedQuestion,
  pickPractice,
  practiceFolders,
  QUESTION_FOLDERS,
  topicsOf,
} from "@/lib/questions";
import { idSchema } from "@/lib/validations/company";
import bank from "@/server/questions/bank.json";

import { questionBankSql } from "../../scripts/question-bank-sql.mjs";

const row = {
  id: "1",
  folder: "javascript" as const,
  question_type: "technical" as const,
  difficulty: "easy" as const,
  question: "What is a closure?",
  question_es: "¿Qué es un closure?",
  topic: "Performance",
  topic_es: "Rendimiento",
  answer_hint: "Scope",
  answer_hint_es: null,
};

const question = (over: Partial<BankQuestion>): BankQuestion => ({
  id: "q",
  folder: "frontend",
  type: "technical",
  difficulty: "easy",
  topic: "React",
  question: "Why keys?",
  answerHint: null,
  ...over,
});

const ALL = {
  query: "",
  folders: QUESTION_FOLDERS,
} as const;

describe("localizedQuestion", () => {
  it("uses the UI language and falls back to English", () => {
    expect(localizedQuestion(row, "es")).toMatchObject({
      question: "¿Qué es un closure?",
      topic: "Rendimiento",
      answerHint: "Scope",
    });
    expect(localizedQuestion(row, "en")).toMatchObject({
      question: "What is a closure?",
      topic: "Performance",
    });
  });
});

describe("filterQuestions", () => {
  const design = question({
    id: "design",
    folder: "system_design",
    difficulty: "hard",
    topic: "Caché",
    question: "Diseña un chat",
    answerHint: "WebSockets",
  });
  const react = question({ id: "react" });

  it.each([
    // Easy first, whatever the order they came in.
    [{}, ["react", "design"]],
    [{ folders: ["system_design" as const] }, ["design"]],
    [{ folders: [] }, []],
    [{ folders: ["frontend" as const], query: "chat" }, []],
    [{ query: "cache" }, ["design"]],
    [{ query: "websockets disena" }, ["design"]],
  ])("applies %o", (filters, ids) => {
    const found = filterQuestions([design, react], { ...ALL, ...filters });
    expect(found.map((item) => item.id)).toEqual(ids);
  });
});

describe("byDifficulty", () => {
  it("groups from easy to hard, skips empty levels and loses none", () => {
    const list = [
      question({ id: "a", difficulty: "easy" }),
      question({ id: "b", difficulty: "hard" }),
      question({ id: "c", difficulty: null }),
    ];
    expect(
      byDifficulty(list).map(({ difficulty, items }) => [
        difficulty,
        items.map((item) => item.id),
      ]),
    ).toEqual([
      ["easy", ["a"]],
      ["hard", ["b"]],
      [null, ["c"]],
    ]);
  });
});

describe("topicsOf", () => {
  it("lists each topic once, as they appear", () => {
    const list = ["React", "CSS", "React", null].map((topic) =>
      question({ topic }),
    );
    expect(topicsOf(list)).toEqual(["React", "CSS"]);
  });
});

describe("applicationFolders", () => {
  it("puts stored topics in display order, without About you", () => {
    expect(applicationFolders(["testing", "about_you", "frontend"])).toEqual([
      "frontend",
      "testing",
    ]);
  });
});

describe("foldersFor", () => {
  it("adds About you to the topics", () => {
    expect(foldersFor(["backend", "databases"])).toEqual([
      "backend",
      "databases",
      "about_you",
    ]);
  });

  it("shows every folder without topics", () => {
    expect(foldersFor([])).toEqual([...QUESTION_FOLDERS]);
  });
});

describe("practiceFolders", () => {
  const technical = [
    "frontend",
    "javascript",
    "backend",
    "databases",
    "testing",
  ] as const;

  it.each([
    ["hr", ["backend"], ["about_you"]],
    ["behavioral", [], ["about_you"]],
    ["system_design", ["backend"], ["system_design"]],
    ["technical", ["backend", "system_design"], ["backend"]],
    ["technical", ["system_design"], technical],
    ["technical", [], technical],
  ] as const)("%s with %j → %j", (type, topics, expected) => {
    expect(practiceFolders(type, [...topics])).toEqual(expected);
  });
});

describe("pickPractice", () => {
  const list = [
    question({ id: "f1" }),
    question({ id: "f2" }),
    question({ id: "f3" }),
    question({ id: "b1", folder: "backend" }),
    question({ id: "d1", folder: "databases" }),
  ];
  const ids = (limit: number) =>
    pickPractice(list, ["frontend", "backend"], limit).map((item) => item.id);

  it("takes turns between folders up to the limit", () => {
    expect(ids(3)).toEqual(["f1", "b1", "f2"]);
  });

  it("fills up from the folders that have more", () => {
    expect(ids(10)).toEqual(["f1", "b1", "f2", "f3"]);
  });
});

describe("isInChecklist", () => {
  it("finds the question in either language", () => {
    expect(isInChecklist(row, ["¿Qué es un closure?"])).toBe(true);
    expect(isInChecklist(row, ["What is a closure?"])).toBe(true);
    expect(isInChecklist(row, ["Closures"])).toBe(false);
    expect(isInChecklist({ ...row, question_es: null }, [])).toBe(false);
  });
});

describe("bank content", () => {
  it("has valid, unique questions that fit in a checklist", () => {
    expect(new Set(bank.map((item) => item.id)).size).toBe(bank.length);
    for (const key of ["en", "es"] as const) {
      const texts = bank.map((item) => item.question[key]);
      expect(new Set(texts).size).toBe(bank.length);
    }
    for (const item of bank) {
      expect(idSchema.safeParse(item.id).success).toBe(true);
      expect(QUESTION_FOLDERS).toContain(item.folder);
      expect(item.folder === "about_you").toBe(item.type === "behavioral");
      expect(DIFFICULTIES).toContain(item.difficulty);
      for (const text of [item.topic, item.question, item.hint]) {
        expect(text.en.trim()).not.toBe("");
        expect(text.es.trim()).not.toBe("");
      }
      expect(item.question.en.length).toBeLessThanOrEqual(CHECKLIST_LABEL_MAX);
      expect(item.question.es.length).toBeLessThanOrEqual(CHECKLIST_LABEL_MAX);
    }
  });

  it("leaves no folder empty", () => {
    expect(new Set(bank.map((item) => item.folder))).toEqual(
      new Set(QUESTION_FOLDERS),
    );
  });

  it("matches the SQL seed (run scripts/question-bank-sql.mjs)", () => {
    const sql = readFileSync("supabase/seeds/question_bank.sql", "utf8");
    expect(sql.replaceAll("\r\n", "\n")).toBe(questionBankSql(bank));
  });
});
