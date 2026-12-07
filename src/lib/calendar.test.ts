import { describe, expect, it } from "vitest";

import {
  type CalendarApplication,
  type CalendarClock,
  calendarEvents,
  matchesQuery,
  monthGrid,
  overlapLanes,
  parseDay,
  shiftDay,
  sortResults,
  timeIn,
  weekGrid,
} from "@/lib/calendar";
import type { ApplicationStatus } from "@/lib/constants";

// Wednesday 2026-12-09, 12:00 in Madrid.
const clock: CalendarClock = {
  now: new Date("2026-12-09T11:00:00Z"),
  timeZone: "Europe/Madrid",
  weekStartsOn: 1,
};

let seq = 0;
const app = (
  status: ApplicationStatus,
  fields: Partial<CalendarApplication> = {},
): CalendarApplication => ({
  id: `a${++seq}`,
  roleTitle: "Frontend developer",
  status,
  appliedAt: null,
  deadline: null,
  company: { id: "c1", name: "Acme", logo: null },
  interviews: [],
  followUps: [],
  ...fields,
});
const interview = (
  scheduledAt: string,
  status: "scheduled" | "done" | "cancelled" = "scheduled",
) => ({
  id: `i${++seq}`,
  type: "technical" as const,
  format: "video" as const,
  scheduledAt,
  status,
  interviewer: null,
  checklist: [],
});

const kinds = (apps: CalendarApplication[], from: string, to: string) =>
  calendarEvents(apps, clock, from, to).map((e) => [
    e.kind,
    e.day,
    e.past,
    e.manual,
  ]);

describe("monthGrid", () => {
  it("always shows six weeks from the week of the 1st", () => {
    const days = monthGrid("2026-12-17", 1);
    expect(days).toHaveLength(42);
    expect(days[0]).toBe("2026-11-30"); // Monday before Tue 1 Dec
    expect(days.at(-1)).toBe("2027-01-10");
  });

  it("follows the first weekday", () => {
    expect(monthGrid("2026-12-17", 0)[0]).toBe("2026-11-29");
    // February 2026 starts on a Sunday.
    expect(monthGrid("2026-02-10", 0)[0]).toBe("2026-02-01");
  });
});

describe("weekGrid", () => {
  it("lists the seven days of the week", () => {
    expect(weekGrid("2026-12-09", 1)).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });
});

describe("shiftDay", () => {
  it.each([
    ["2026-12-09", "week", 1, "2026-12-16"],
    ["2026-12-09", "week", -1, "2026-12-02"],
    ["2026-12-09", "month", 1, "2027-01-09"],
    ["2026-01-31", "month", 1, "2026-02-28"],
    ["2026-03-31", "month", -1, "2026-02-28"],
  ] as const)("moves %s one %s by %i", (day, view, direction, result) => {
    expect(shiftDay(day, view, direction)).toBe(result);
  });
});

describe("parseDay", () => {
  it.each([
    ["2026-12-09", "2026-12-09"],
    ["2026-02-30", null],
    ["2026-12-9", null],
    ["tomorrow", null],
    [undefined, null],
    [["2026-12-09"], null],
  ])("reads %s as %s", (value, result) => {
    expect(parseDay(value)).toBe(result);
  });
});

describe("calendarEvents", () => {
  it("shows scheduled and done interviews in range, never cancelled ones", () => {
    const apps = [
      app("interview", {
        interviews: [
          interview("2026-12-10T09:00:00Z"),
          interview("2026-12-08T09:00:00Z", "done"),
          interview("2026-12-08T10:00:00Z"), // date passed, not logged yet
          interview("2026-12-11T09:00:00Z", "cancelled"),
          interview("2026-12-20T09:00:00Z"), // out of range
        ],
      }),
    ];
    expect(kinds(apps, "2026-12-07", "2026-12-13")).toEqual([
      ["interview", "2026-12-08", true, false],
      ["interview", "2026-12-08", true, false],
      ["interview", "2026-12-10", false, false],
    ]);
  });

  it("shows deadlines only while the application waits for an answer", () => {
    const apps = [
      app("saved", { deadline: "2026-12-08" }),
      app("applied", { deadline: "2026-12-12" }),
      app("interview", { deadline: "2026-12-12" }),
    ];
    expect(kinds(apps, "2026-12-07", "2026-12-13")).toEqual([
      ["deadline", "2026-12-08", true, false],
      ["deadline", "2026-12-12", false, false],
    ]);
  });

  it("adds automatic follow-ups unless the user added their own", () => {
    const apps = [
      app("applied", { appliedAt: "2026-12-03" }),
      app("applied", {
        appliedAt: "2026-12-03",
        followUps: [
          { id: "f1", dueAt: "2026-12-12T08:00:00Z", status: "pending" },
        ],
      }),
    ];
    expect(kinds(apps, "2026-12-07", "2026-12-13")).toEqual([
      ["followUp", "2026-12-10", false, false],
      ["followUp", "2026-12-12", false, true],
    ]);
  });

  it("keeps the automatic follow-up away once the user's own is done", () => {
    const apps = [
      app("applied", {
        appliedAt: "2026-12-03",
        followUps: [
          { id: "f1", dueAt: "2026-12-08T08:00:00Z", status: "done" },
        ],
      }),
    ];
    expect(kinds(apps, "2026-12-07", "2026-12-13")).toEqual([]);
  });

  it("puts each interview on the user's own day", () => {
    // 23:30 UTC on the 9th is the 10th in Madrid.
    const apps = [
      app("interview", { interviews: [interview("2026-12-09T23:30:00Z")] }),
    ];
    expect(kinds(apps, "2026-12-10", "2026-12-10")).toHaveLength(1);
    expect(kinds(apps, "2026-12-09", "2026-12-09")).toHaveLength(0);
  });
});

describe("timeIn", () => {
  it("gives the hour of a moment in the user's time zone", () => {
    expect(timeIn("2026-12-09T09:30:00Z", "Europe/Madrid")).toBe(10.5);
    expect(timeIn("2026-12-09T09:30:00Z", "UTC")).toBe(9.5);
  });
});

describe("overlapLanes", () => {
  it("puts overlapping events side by side and lone ones full width", () => {
    expect(
      overlapLanes([
        { id: "a", hour: 10 },
        { id: "b", hour: 10 },
        { id: "c", hour: 10.5 },
        { id: "d", hour: 11 },
        { id: "e", hour: 14 },
      ]),
    ).toEqual({
      a: { lane: 0, lanes: 3 },
      b: { lane: 1, lanes: 3 },
      c: { lane: 2, lanes: 3 },
      // Reuses the first lane once "a" has ended.
      d: { lane: 0, lanes: 3 },
      e: { lane: 0, lanes: 1 },
    });
  });
});

describe("matchesQuery", () => {
  it.each([
    ["Stripe Frontend engineer Technical interview", "", true],
    ["Stripe Frontend engineer Technical interview", "stripe", true],
    ["Stripe Frontend engineer Technical interview", "front STRIPE", true],
    ["Stripe Frontend engineer Technical interview", "stripe backend", false],
    ["Entrevista: Técnica · Revolut", "tecnica revolut", true],
    ["Entrevista: Técnica · Revolut", "  revo  ", true],
  ])("%s matches %j: %s", (text, query, result) => {
    expect(matchesQuery(text, query)).toBe(result);
  });
});

describe("sortResults", () => {
  it("lists what is ahead first, then the past from the latest", () => {
    const apps = [
      app("saved", { deadline: "2026-12-20" }),
      app("saved", { deadline: "2026-12-10" }),
      app("saved", { deadline: "2026-12-01" }),
      app("saved", { deadline: "2026-12-05" }),
    ];
    const events = calendarEvents(apps, clock, "2026-01-01", "2027-12-31");
    expect(sortResults(events, "2026-12-09").map((e) => e.day)).toEqual([
      "2026-12-10",
      "2026-12-20",
      "2026-12-05",
      "2026-12-01",
    ]);
  });
});
