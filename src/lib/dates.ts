/** YYYY-MM-DD of a date in the local time zone. */
export function toIsoDay(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/** YYYY-MM-DD of a moment in the given IANA time zone. */
export function dayIn(date: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Calendar day `days` after (or before, if negative) a YYYY-MM-DD day. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** First day of the week per UI language: Sunday in US English, Monday in Spanish. */
export const WEEK_STARTS_ON = { en: 0, es: 1 } as const;

/** First and last day (YYYY-MM-DD) of the calendar week that holds `day`. */
export function weekOf(
  day: string,
  weekStartsOn: number,
): { start: string; end: string } {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  const start = addDays(day, -((weekday - weekStartsOn + 7) % 7));
  return { start, end: addDays(start, 6) };
}

/**
 * ISO instant of noon on a YYYY-MM-DD day in the given IANA time zone, so a
 * date-only event lands on that same day for the user. Noon is far from the
 * night-time DST switches, so one offset lookup is enough.
 */
export function noonIn(day: string, timeZone: string): string {
  const utcNoon = new Date(`${day}T12:00:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(utcNoon)
      .map((part) => [part.type, part.value]),
  );
  const local = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  );
  const offset = local - utcNoon.getTime();
  return new Date(utcNoon.getTime() - offset).toISOString();
}
