/** A time zone as the picker shows it: "Mexico City", "America", "GMT-6". */
export type TimeZoneOption = {
  id: string;
  city: string;
  region: string;
  offset: string;
};

/** The zone, if the runtime knows it. Fixed offsets ("+02:00") don't count: they ignore summer time. */
export function validTimeZone(value: string | null | undefined): string | null {
  if (!value || !/^[A-Za-z]/.test(value)) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value;
  } catch {
    return null;
  }
}

/** "America/Argentina/Buenos_Aires" → city "Buenos Aires", region "America". */
export function splitTimeZone(id: string) {
  const parts = id.replaceAll("_", " ").split("/");
  return {
    city: parts.at(-1) ?? id,
    region: parts.length > 1 ? parts[0] : "",
  };
}

/**
 * Every zone the runtime knows, by city, with its offset at `now`. `current`
 * is always included: browsers leave out some valid names, like UTC.
 */
export function timeZoneOptions(current: string, now: Date): TimeZoneOption[] {
  const ids = new Set([...Intl.supportedValuesOf("timeZone"), "UTC", current]);
  return [...ids]
    .map((id) => ({ id, ...splitTimeZone(id), offset: offsetOf(id, now) }))
    .sort((a, b) => a.city.localeCompare(b.city));
}

function offsetOf(timeZone: string, now: Date) {
  return (
    new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "shortOffset" })
      .formatToParts(now)
      .find((part) => part.type === "timeZoneName")?.value ?? ""
  );
}
