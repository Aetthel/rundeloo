import { describe, expect, it } from "vitest";

import type { ApplicationStatus } from "@/lib/constants";
import {
  attentionItems,
  type Clock,
  type DashboardApplication,
  type DashboardInterview,
  followUpDay,
  partOfDay,
  pipelineCounts,
  recentApplications,
  responseRate,
  weekEvents,
  weekMetrics,
} from "@/lib/dashboard";

// Wednesday 2026-12-09, 12:00 in Madrid. Week Mon 7 – Sun 13.
const clock: Clock = {
  now: new Date("2026-12-09T11:00:00Z"),
  timeZone: "Europe/Madrid",
  weekStartsOn: 1,
};

let seq = 0;
const interview = (
  scheduledAt: string,
  pending = 0,
  status: DashboardInterview["status"] = "scheduled",
): DashboardInterview => ({
  id: `i${++seq}`,
  type: "technical",
  format: "video",
  scheduledAt,
  status,
  interviewer: null,
  prep: { pending, total: pending + 1 },
});

const app = (
  status: ApplicationStatus,
  fields: Partial<DashboardApplication> = {},
): DashboardApplication => ({
  id: `a${++seq}`,
  roleTitle: "Frontend developer",
  status,
  statusChangedAt: "2026-12-01T10:00:00Z",
  workMode: null,
  appliedAt: null,
  deadline: null,
  company: { id: "c1", name: "Acme", logo: null },
  interviews: [],
  ...fields,
});

const summary = (apps: DashboardApplication[], at: Clock = clock) =>
  weekEvents(apps, at).events.map((e) => [e.kind, e.day, e.past]);

describe("followUpDay", () => {
  it("is a week after applying, only while waiting for an answer", () => {
    expect(followUpDay(app("applied", { appliedAt: "2026-12-02" }))).toBe(
      "2026-12-09",
    );
    expect(followUpDay(app("interview", { appliedAt: "2026-12-02" }))).toBe(
      null,
    );
    expect(followUpDay(app("applied"))).toBe(null);
  });
});

describe("weekEvents", () => {
  it("lays out the seven days of the user's week", () => {
    expect(weekEvents([], clock)).toEqual({
      today: "2026-12-09",
      days: [
        "2026-12-07",
        "2026-12-08",
        "2026-12-09",
        "2026-12-10",
        "2026-12-11",
        "2026-12-12",
        "2026-12-13",
      ],
      events: [],
    });
    expect(weekEvents([], { ...clock, weekStartsOn: 0 }).days[0]).toBe(
      "2026-12-06",
    );
  });

  it("places scheduled interviews of this week, past ones marked", () => {
    const apps = [
      app("interview", {
        interviews: [
          interview("2026-12-10T15:00:00Z"),
          interview("2026-12-08T09:00:00Z"),
          interview("2026-12-14T09:00:00Z"), // next week
          interview("2026-12-08T10:00:00Z", 0, "done"),
          interview("2026-12-10T09:00:00Z", 0, "cancelled"),
        ],
      }),
    ];
    expect(summary(apps)).toEqual([
      ["interview", "2026-12-08", true],
      ["interview", "2026-12-10", false],
    ]);
  });

  it("uses the user's time zone to tell which day an interview is on", () => {
    // 23:30 UTC on the 13th is already Monday the 14th in Madrid.
    const apps = [
      app("interview", { interviews: [interview("2026-12-13T23:30:00Z")] }),
    ];
    expect(summary(apps)).toEqual([]);
    expect(summary(apps, { ...clock, timeZone: "UTC" })).toEqual([
      ["interview", "2026-12-13", false],
    ]);
  });

  it("adds deadlines of open applications, follow-ups due and applications sent", () => {
    const apps = [
      app("saved", { deadline: "2026-12-11" }),
      app("rejected", { deadline: "2026-12-11" }), // closed: no deadline
      app("applied", { appliedAt: "2026-12-02" }), // follow-up due today
      app("applied", { appliedAt: "2026-12-08" }), // sent this week
      app("applied", { appliedAt: "2026-11-20" }), // follow-up overdue: not here
    ];
    expect(summary(apps)).toEqual([
      ["applied", "2026-12-08", true],
      ["followUp", "2026-12-09", false],
      ["deadline", "2026-12-11", false],
    ]);
  });

  it("orders a day: interviews by time, then deadlines, follow-ups and sent", () => {
    const apps = [
      app("applied", { appliedAt: "2026-12-09" }),
      app("applied", { appliedAt: "2026-12-02" }),
      app("saved", { deadline: "2026-12-09" }),
      app("interview", {
        interviews: [
          interview("2026-12-09T16:00:00Z"),
          interview("2026-12-09T13:00:00Z"),
        ],
      }),
    ];
    expect(weekEvents(apps, clock).events.map((e) => e.kind)).toEqual([
      "interview",
      "interview",
      "deadline",
      "followUp",
      "applied",
    ]);
  });
});

describe("weekMetrics", () => {
  it("counts what the board shows, today and over the week", () => {
    const apps = [
      app("interview", {
        interviews: [
          interview("2026-12-09T08:00:00Z", 4), // earlier today: no prep left to do
          interview("2026-12-09T17:00:00Z", 2),
          interview("2026-12-11T09:00:00Z", 3),
        ],
      }),
      app("applied", { appliedAt: "2026-12-02" }),
      app("applied", { appliedAt: "2026-12-07" }),
      app("saved", { deadline: "2026-12-13" }),
    ];
    expect(weekMetrics(weekEvents(apps, clock))).toEqual({
      interview: { today: 2, week: 3 },
      followUp: { today: 1, week: 1 },
      deadline: { today: 0, week: 1 },
      applied: { today: 0, week: 1 },
      prep: { today: 2, week: 5 },
    });
  });
});

describe("attentionItems", () => {
  it("lists what waits on the user, most urgent first", () => {
    const offer = app("offer");
    const missed = app("interview", {
      interviews: [interview("2026-12-08T09:00:00Z")],
    });
    const late = app("applied", { appliedAt: "2026-11-20" });
    const later = app("applied", { appliedAt: "2026-11-25" });
    const closing = app("saved", { deadline: "2026-12-11" });
    const apps = [
      closing,
      later,
      late,
      missed,
      offer,
      app("saved", { deadline: "2026-12-20" }), // not soon
      app("applied", { appliedAt: "2026-12-05" }), // not due yet
      app("applied", { deadline: "2026-12-10", appliedAt: "2026-12-08" }), // already sent
    ];
    expect(
      attentionItems(apps, clock).map((item) =>
        item.kind === "logInterview"
          ? [item.kind, item.item.app.id]
          : [item.kind, item.app.id],
      ),
    ).toEqual([
      ["offer", offer.id],
      ["logInterview", missed.id],
      ["followUp", late.id],
      ["followUp", later.id],
      ["deadline", closing.id],
    ]);
  });
});

describe("pipelineCounts", () => {
  it("lists every status in funnel order, empty ones included", () => {
    const apps = [app("offer"), app("saved"), app("saved")];
    expect(pipelineCounts(apps)).toEqual([
      { status: "saved", count: 2 },
      { status: "applied", count: 0 },
      { status: "interview", count: 0 },
      { status: "offer", count: 1 },
      { status: "on_hold", count: 0 },
      { status: "rejected", count: 0 },
    ]);
  });
});

describe("responseRate", () => {
  it("is the share of sent applications that got an answer", () => {
    expect(responseRate([app("saved")])).toBe(null);
    expect(
      responseRate([
        app("applied", { appliedAt: "2026-12-01" }),
        app("interview", { appliedAt: "2026-12-01" }),
        app("rejected", { appliedAt: "2026-12-01" }),
        app("on_hold", { appliedAt: "2026-12-01" }),
        app("saved"),
      ]),
    ).toBe(0.5);
  });
});

describe("recentApplications", () => {
  it("shows the ones that moved last", () => {
    const old = app("saved", { statusChangedAt: "2026-11-01T00:00:00Z" });
    const fresh = app("applied", { statusChangedAt: "2026-12-08T00:00:00Z" });
    const mid = app("offer", { statusChangedAt: "2026-12-03T00:00:00Z" });
    expect(recentApplications([old, fresh, mid], 2)).toEqual([fresh, mid]);
  });
});

describe("partOfDay", () => {
  it.each([
    ["2026-12-09T07:00:00Z", "morning"],
    ["2026-12-09T11:00:00Z", "afternoon"],
    ["2026-12-09T19:30:00Z", "evening"],
  ])("at %s in Madrid it is %s", (iso, part) => {
    expect(partOfDay({ ...clock, now: new Date(iso) })).toBe(part);
  });
});
