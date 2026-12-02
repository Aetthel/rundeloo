"use client";

import { type DateTimeFormatOptions, useFormatter } from "next-intl";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Time zone of the browser. The server doesn't know it, so the first render
 * uses the server's and the right one comes in right after.
 */
export function useBrowserTimeZone(): string | undefined {
  return useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => undefined,
  );
}

/** A moment shown in the user's own time zone. */
export function LocalDateTime({
  value,
  options,
}: {
  value: string;
  options: DateTimeFormatOptions;
}) {
  const format = useFormatter();
  const timeZone = useBrowserTimeZone();

  return (
    <time dateTime={value}>
      {format.dateTime(
        new Date(value),
        timeZone ? { ...options, timeZone } : options,
      )}
    </time>
  );
}
