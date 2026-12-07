import { describe, expect, it } from "vitest";

import type { ApplicationStatus } from "@/lib/constants";
import {
  type Clock,
  type DashboardApplication,
  type DashboardInterview,
  dashboardMetrics,
  followUpDay,
  pipelineCounts,
  recentApplications,
  responseRate,
  upcomingEvents,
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

describe("dashboardMetrics", () => {
  it("counts interviews today and in the rest of the week", () => {
    const apps = [
      app("interview", {
        interviews: [
          // Earlier today: still today's interview.
          interview("2026-12-09T08:00:00Z"),
          interview("2026-12-09T15:00:00Z"),
          interview("2026-12-12T09:00:00Z"),
          // Next week, last week and cancelled ones don't count.
          interview("2026-12-14T09:00:00Z"),
          interview("2026-12-08T09:00:00Z", 0, "done"),
          interview("2026-12-10T09:00:00Z", 0, "cancelled"),
        ],
      }),
    ];
    expect(dashboardMetrics(apps, clock).interviews).toEqual({
      today: 2,
      week: 3,
    });
  });

  it("uses the user's time zone to tell which day an interview is on", () => {
    // 23:30 UTC on the 9th is already the 10th in Madrid.
    const apps = [
      app("interview", { interviews: [interview("2026-12-09T23:30:00Z")] }),
    ];
    expect(dashboardMetrics(apps, clock).interviews.today).toBe(0);
    expect(
      dashboardMetrics(apps, { ...clock, timeZone: "UTC" }).interviews.today,
    ).toBe(1);
  });

  it("keeps overdue follow-ups counting until the user acts", () => {
    const apps = [
      app("applied", { appliedAt: "2026-11-20" }), // overdue
      app("applied", { appliedAt: "2026-12-02" }), // due today
      app("applied", { appliedAt: "2026-12-05" }), // due Saturday
      app("applied", { appliedAt: "2026-12-08" }), // next week
    ];
    expect(dashboardMetrics(apps, clock).followUps).toEqual({
      today: 2,
      week: 3,
    });
  });

  it("counts deadlines of open applications only", () => {
    const apps = [
      app("saved", { deadline: "2026-12-09" }),
      app("applied", { deadline: "2026-12-13" }),
      app("saved", { deadline: "2026-12-08" }), // passed
      app("rejected", { deadline: "2026-12-10" }),
    ];
    expect(dashboardMetrics(apps, clock).deadlines).toEqual({
      today: 1,
      week: 2,
    });
  });

  it("counts applications sent today and since the week started", () => {
    const apps = [
      app("applied", { appliedAt: "2026-12-09" }),
      app("interview", { appliedAt: "2026-12-07" }),
      app("applied", { appliedAt: "2026-12-06" }), // last week
    ];
    expect(dashboardMetrics(apps, clock).applied).toEqual({
      today: 1,
      week: 2,
    });
  });

  it("adds up prep tasks left and points at the next interview with some", () => {
    const later = interview("2026-12-11T09:00:00Z", 3);
    const apps = [
      app("interview", {
        interviews: [
          interview("2026-12-09T08:00:00Z", 5), // passed: no longer prep
          interview("2026-12-09T16:00:00Z", 0),
          interview("2026-12-09T17:00:00Z", 2),
          later,
          interview("2026-12-15T09:00:00Z", 4),
        ],
      }),
    ];
    const { prepTasks } = dashboardMetrics(apps, clock);
    expect(prepTasks.today).toBe(2);
    expect(prepTasks.week).toBe(5);
    expect(prepTasks.next?.interview.scheduledAt).toBe("2026-12-09T17:00:00Z");
  });

  it("starts the week on Sunday for US English", () => {
    const apps = [app("applied", { appliedAt: "2026-12-06" })];
    expect(
      dashboardMetrics(apps, { ...clock, weekStartsOn: 0 }).applied.week,
    ).toBe(1);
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

describe("upcomingEvents", () => {
  it("lists the next seven days, soonest first and overdue follow-ups on top", () => {
    const apps = [
      app("saved", { deadline: "2026-12-15" }), // day 7: included
      app("saved", { deadline: "2026-12-16" }), // day 8: out
      app("applied", { appliedAt: "2026-11-25" }), // overdue follow-up
      app("interview", {
        interviews: [
          interview("2026-12-10T15:00:00Z"),
          interview("2026-12-10T08:00:00Z"),
          interview("2026-12-09T08:00:00Z"), // passed
        ],
      }),
      app("applied", { deadline: "2026-12-10", appliedAt: "2026-12-08" }),
    ];
    expect(
      upcomingEvents(apps, clock).map((event) => [
        event.kind,
        event.day,
        event.kind === "interview" ? event.at : null,
      ]),
    ).toEqual([
      ["followUp", "2026-12-02", null],
      ["interview", "2026-12-10", "2026-12-10T08:00:00Z"],
      ["interview", "2026-12-10", "2026-12-10T15:00:00Z"],
      ["deadline", "2026-12-10", null],
      ["deadline", "2026-12-15", null],
      ["followUp", "2026-12-15", null],
    ]);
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
