import type { Locale } from "@/i18n/config";
import { matchesQuery } from "@/lib/search";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
type QuestionRow = Pick<
  Database["public"]["Tables"]["question_bank"]["Row"],
  | "id"
  | "question_type"
  | "difficulty"
  | "question"
  | "question_es"
  | "topic"
  | "topic_es"
  | "answer_hint"
  | "answer_hint_es"
>;

export const QUESTION_TYPES = [
  "technical",
  "behavioral",
  "system_design",
] as const satisfies readonly Enums["question_type"][];

export const DIFFICULTIES = [
  "easy",
  "medium",
  "hard",
] as const satisfies readonly Enums["difficulty_level"][];

/** Columns `localizedQuestion` needs. */
export const QUESTION_COLUMNS =
  "id, question_type, difficulty, question, question_es, topic, topic_es, answer_hint, answer_hint_es";

/** A question of the bank, already in the user's language. */
export type BankQuestion = {
  id: string;
  type: Enums["question_type"];
  difficulty: Enums["difficulty_level"] | null;
  topic: string | null;
  question: string;
  answerHint: string | null;
};

/** The question in the UI language; English where a translation is missing. */
export function localizedQuestion(
  row: QuestionRow,
  locale: Locale,
): BankQuestion {
  const es = locale === "es";
  return {
    id: row.id,
    type: row.question_type,
    difficulty: row.difficulty,
    topic: (es && row.topic_es) || row.topic,
    question: (es && row.question_es) || row.question,
    answerHint: (es && row.answer_hint_es) || row.answer_hint,
  };
}

export type QuestionFilters = {
  query: string;
  type: Enums["question_type"] | "all";
  topic: string | "all";
  difficulty: Enums["difficulty_level"] | "all";
};

/** Questions that pass every filter. The search covers text, topic and hint. */
export function filterQuestions(
  questions: BankQuestion[],
  { query, type, topic, difficulty }: QuestionFilters,
): BankQuestion[] {
  return questions.filter(
    (item) =>
      (type === "all" || item.type === type) &&
      (topic === "all" || item.topic === topic) &&
      (difficulty === "all" || item.difficulty === difficulty) &&
      matchesQuery(
        [item.question, item.topic, item.answerHint].filter(Boolean).join(" "),
        query,
      ),
  );
}

/** Topics of the questions of a type, each once, in alphabetical order. */
export function topicsOf(
  questions: BankQuestion[],
  type: QuestionFilters["type"],
  locale: string,
): string[] {
  const topics = questions.flatMap((item) =>
    item.topic && (type === "all" || item.type === type) ? [item.topic] : [],
  );
  return [...new Set(topics)].sort((a, b) => a.localeCompare(b, locale));
}

/**
 * Whether a checklist already has a question. It is stored as plain text in
 * the language the user had then, so both versions count.
 */
export function isInChecklist(
  row: Pick<QuestionRow, "question" | "question_es">,
  labels: string[],
): boolean {
  return labels.some(
    (label) => label === row.question || label === row.question_es,
  );
}
