import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { CHECKLIST_LABEL_MAX } from "@/lib/interview-prep";
import {
  type BankQuestion,
  DIFFICULTIES,
  filterQuestions,
  isInChecklist,
  localizedQuestion,
  QUESTION_TYPES,
  topicsOf,
} from "@/lib/questions";
import { idSchema } from "@/lib/validations/company";
import bank from "@/server/questions/bank.json";

import { questionBankSql } from "../../scripts/question-bank-sql.mjs";

const row = {
  id: "1",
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
  type: "technical",
  difficulty: "easy",
  topic: "React",
  question: "Why keys?",
  answerHint: null,
  ...over,
});

const ALL = {
  query: "",
  type: "all",
  topic: "all",
  difficulty: "all",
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
  const react = question({ id: "react" });
  const design = question({
    id: "design",
    type: "system_design",
    difficulty: "hard",
    topic: "Caché",
    question: "Diseña un chat",
    answerHint: "WebSockets",
  });

  it.each([
    [{}, ["react", "design"]],
    [{ type: "system_design" as const }, ["design"]],
    [{ topic: "React" }, ["react"]],
    [{ difficulty: "hard" as const }, ["design"]],
    [{ type: "technical" as const, difficulty: "hard" as const }, []],
    [{ query: "cache" }, ["design"]],
    [{ query: "websockets disena" }, ["design"]],
  ])("applies %o", (filters, ids) => {
    const found = filterQuestions([react, design], { ...ALL, ...filters });
    expect(found.map((item) => item.id)).toEqual(ids);
  });
});

describe("topicsOf", () => {
  it("lists each topic of the type once, sorted", () => {
    const list = [
      question({ topic: "React" }),
      question({ topic: "CSS" }),
      question({ topic: "React" }),
      question({ topic: null }),
      question({ type: "behavioral", topic: "Growth" }),
    ];
    expect(topicsOf(list, "technical", "en")).toEqual(["CSS", "React"]);
    expect(topicsOf(list, "all", "en")).toEqual(["CSS", "Growth", "React"]);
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
      expect(QUESTION_TYPES).toContain(item.type);
      expect(DIFFICULTIES).toContain(item.difficulty);
      for (const text of [item.topic, item.question, item.hint]) {
        expect(text.en.trim()).not.toBe("");
        expect(text.es.trim()).not.toBe("");
      }
      expect(item.question.en.length).toBeLessThanOrEqual(CHECKLIST_LABEL_MAX);
      expect(item.question.es.length).toBeLessThanOrEqual(CHECKLIST_LABEL_MAX);
    }
  });

  it("matches the SQL seed (run scripts/question-bank-sql.mjs)", () => {
    const sql = readFileSync("supabase/seeds/question_bank.sql", "utf8");
    expect(sql.replaceAll("\r\n", "\n")).toBe(questionBankSql(bank));
  });
});
