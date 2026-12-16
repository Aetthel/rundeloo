import type { Locale } from "@/i18n/config";
import { matchesQuery } from "@/lib/search";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
type QuestionRow = Pick<
  Database["public"]["Tables"]["question_bank"]["Row"],
  | "id"
  | "folder"
  | "question_type"
  | "difficulty"
  | "question"
  | "question_es"
  | "topic"
  | "topic_es"
  | "answer_hint"
  | "answer_hint_es"
>;

export type QuestionFolder = Enums["question_folder"];

/** Folders of the bank, in the order they show. Fixed: users can't add any. */
export const QUESTION_FOLDERS = [
  "frontend",
  "javascript",
  "backend",
  "databases",
  "testing",
  "system_design",
  "about_you",
] as const satisfies readonly QuestionFolder[];

/**
 * The ones an application can be tagged with. "About you" is asked
 * everywhere, so it always shows and is never a topic to choose.
 */
export const APPLICATION_FOLDERS = [
  "frontend",
  "javascript",
  "backend",
  "databases",
  "testing",
  "system_design",
] as const satisfies readonly QuestionFolder[];

export type ApplicationFolder = (typeof APPLICATION_FOLDERS)[number];

/** Topics as stored, in display order. */
export const applicationFolders = (
  stored: QuestionFolder[],
): ApplicationFolder[] =>
  APPLICATION_FOLDERS.filter((folder) => stored.includes(folder));

export const DIFFICULTIES = [
  "easy",
  "medium",
  "hard",
] as const satisfies readonly Enums["difficulty_level"][];

/** Columns `localizedQuestion` needs. */
export const QUESTION_COLUMNS =
  "id, folder, question_type, difficulty, question, question_es, topic, topic_es, answer_hint, answer_hint_es";

/** A question of the bank, already in the user's language. */
export type BankQuestion = {
  id: string;
  folder: QuestionFolder;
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
    folder: row.folder,
    type: row.question_type,
    difficulty: row.difficulty,
    topic: (es && row.topic_es) || row.topic,
    question: (es && row.question_es) || row.question,
    answerHint: (es && row.answer_hint_es) || row.answer_hint,
  };
}

/** Folders of an application: its topics plus "About you". All without topics. */
export function foldersFor(topics: ApplicationFolder[]): QuestionFolder[] {
  return QUESTION_FOLDERS.filter(
    (folder) =>
      topics.length === 0 ||
      folder === "about_you" ||
      topics.includes(folder as ApplicationFolder),
  );
}

/**
 * Folders to practise for an interview. Behavioral and HR rounds are about
 * the person, system design has its own folder, and a technical one takes the
 * application's topics (every technical folder until it has some).
 */
export function practiceFolders(
  interview: Enums["interview_type"],
  topics: ApplicationFolder[],
): QuestionFolder[] {
  if (interview === "system_design") return ["system_design"];
  if (interview !== "technical") return ["about_you"];
  const technical = APPLICATION_FOLDERS.filter(
    (folder) => folder !== "system_design",
  );
  const chosen = technical.filter((folder) => topics.includes(folder));
  return chosen.length ? chosen : technical;
}

/** `limit` questions taking turns between folders, so each one is present. */
export function pickPractice(
  questions: BankQuestion[],
  folders: QuestionFolder[],
  limit: number,
): BankQuestion[] {
  const piles = folders.map((folder) =>
    questions.filter((item) => item.folder === folder),
  );
  const longest = Math.max(0, ...piles.map((pile) => pile.length));
  return Array.from({ length: longest }, (_, i) =>
    piles.flatMap((pile) => pile.slice(i, i + 1)),
  )
    .flat()
    .slice(0, limit);
}

export type QuestionFilters = {
  query: string;
  folders: readonly QuestionFolder[];
};

/**
 * Questions that pass every filter, from easy to hard. The search covers the
 * text, the topic and the hint.
 */
export function filterQuestions(
  questions: BankQuestion[],
  { query, folders }: QuestionFilters,
): BankQuestion[] {
  const level = (item: BankQuestion) =>
    item.difficulty
      ? DIFFICULTIES.indexOf(item.difficulty)
      : DIFFICULTIES.length;
  return questions
    .filter(
      (item) =>
        folders.includes(item.folder) &&
        matchesQuery(
          [item.question, item.topic, item.answerHint]
            .filter(Boolean)
            .join(" "),
          query,
        ),
    )
    .sort((a, b) => level(a) - level(b));
}

/** Questions already sorted from easy to hard, split by difficulty. */
export function byDifficulty(questions: BankQuestion[]) {
  return [...DIFFICULTIES, null]
    .map((difficulty) => ({
      difficulty,
      items: questions.filter((item) => item.difficulty === difficulty),
    }))
    .filter(({ items }) => items.length > 0);
}

/** Topics of some questions, each once, in the order they appear. */
export function topicsOf(questions: BankQuestion[]): string[] {
  return [
    ...new Set(questions.flatMap((item) => (item.topic ? [item.topic] : []))),
  ];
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
