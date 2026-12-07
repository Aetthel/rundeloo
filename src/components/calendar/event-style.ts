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

/**
 * Past events: a grey chip with muted text instead of a faded one, so the
 * text keeps 4.5:1 contrast while it steps back from upcoming events.
 */
const PAST_CHIP = "border-border bg-foreground/[0.03] text-muted-foreground";

export const chipOf = (event: { kind: CalendarKind; past: boolean }) =>
  event.past ? PAST_CHIP : CHIP[event.kind];

export const textOf = (event: { kind: CalendarKind; past: boolean }) =>
  event.past ? "text-muted-foreground" : TEXT[event.kind];

/** Noon UTC of a YYYY-MM-DD day, to format it without shifting the date. */
export const noon = (day: string) => new Date(`${day}T12:00:00Z`);
