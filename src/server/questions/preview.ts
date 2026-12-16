import "server-only";

import type { Locale } from "@/i18n/config";
import { localizedQuestion } from "@/lib/questions";
import bank from "@/server/questions/bank.json";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

// Dev preview (no session, no database): the same questions the seed loads,
// shaped like rows of question_bank.
export const PREVIEW_ROWS = bank.map((item) => ({
  id: item.id,
  folder: item.folder as Enums["question_folder"],
  question_type: item.type as Enums["question_type"],
  difficulty: item.difficulty as Enums["difficulty_level"],
  topic: item.topic.en,
  topic_es: item.topic.es,
  question: item.question.en,
  question_es: item.question.es,
  answer_hint: item.hint.en,
  answer_hint_es: item.hint.es,
}));

export const previewQuestions = (locale: Locale) =>
  PREVIEW_ROWS.map((row) => localizedQuestion(row, locale));
