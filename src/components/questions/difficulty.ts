import type { BankQuestion } from "@/lib/questions";

/** Difficulty as plain colored text, never a chip. */
export const DIFFICULTY_CLASS: Record<
  NonNullable<BankQuestion["difficulty"]>,
  string
> = {
  easy: "text-status-offer",
  medium: "text-status-interview",
  hard: "text-status-rejected",
};
