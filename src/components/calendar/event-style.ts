import type { CalendarKind } from "@/lib/calendar";

// Full class names so Tailwind can see them. Hues: interviews violet,
// follow-ups blue, deadlines amber (docs/design.md, event colors).
export const DOT: Record<CalendarKind, string> = {
  interview: "bg-status-interview",
  deadline: "bg-deadline",
  followUp: "bg-status-applied",
};

/** Tinted chip with a colored left edge. */
export const CHIP: Record<CalendarKind, string> = {
  interview: "border-status-interview bg-status-interview-subtle",
  deadline: "border-deadline bg-deadline-subtle",
  followUp: "border-status-applied bg-status-applied-subtle",
};

export const TEXT: Record<CalendarKind, string> = {
  interview: "text-status-interview",
  deadline: "text-deadline",
  followUp: "text-status-applied",
};

/** Noon UTC of a YYYY-MM-DD day, to format it without shifting the date. */
export const noon = (day: string) => new Date(`${day}T12:00:00Z`);
