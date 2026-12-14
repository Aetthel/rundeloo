import { describe, expect, it } from "vitest";

import type { ApplicationStatus } from "@/lib/constants";
import {
  type Clock,
  conversion,
  type DashboardApplication,
  type DashboardInterview,
  followUpDay,
  metricTrends,
  nextInterviews,
  partOfDay,
  pipelineCounts,
  todayItems,
} from "@/lib/dashboard";

// Wednesday 2026-12-09, 12:00 in Madrid.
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
  history: [],
  followUps: [],
  ...fields,
});

/** A status path: [status, ISO moment] pairs, oldest first. */
const path = (...steps: [ApplicationStatus, string][]) =>
  steps.map(([to, at]) => ({ to, at }));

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

  it("is replaced by a stored follow-up, even a done one", () => {
    expect(
      followUpDay(
        app("applied", {
          appliedAt: "2026-12-02",
          followUps: [
            { dueAt: "2026-12-05T11:00:00Z", status: "done", message: "" },
          ],
        }),
      ),
    ).toBe(null);
  });
});

describe("todayItems · follow-ups", () => {
  it("shows a pending stored follow-up once due, and hides done ones", () => {
    const due = app("applied", {
      appliedAt: "2026-11-20",
      followUps: [
        { dueAt: "2026-12-01T11:00:00Z", status: "pending", message: "" },
      ],
    });
    const done = app("applied", {
      appliedAt: "2026-11-20",
      followUps: [
        { dueAt: "2026-12-01T11:00:00Z", status: "done", message: "" },
      ],
    });
    const later = app("interview", {
      followUps: [
        { dueAt: "2027-01-10T11:00:00Z", status: "pending", message: "" },
      ],
    });
    const items = todayItems([due, done, later], clock);
    expect(items.map((item) => item.kind === "followUp" && item.app)).toEqual([
      due,
    ]);
  });

  it("keeps the stored text and treats an undated one as due today", () => {
    const thanks = app("interview", {
      followUps: [
        {
          dueAt: "2026-12-07T11:00:00Z",
          status: "pending",
          message: "Send a thank-you note",
        },
      ],
    });
    const undated = app("applied", {
      appliedAt: "2026-12-08",
      followUps: [{ dueAt: null, status: "pending", message: "" }],
    });
    const automatic = app("applied", { appliedAt: "2026-12-01" });
    const items = todayItems([undated, thanks, automatic], clock).flatMap(
      (item) =>
        item.kind === "followUp"
          ? [{ app: item.app, since: item.since, message: item.message }]
          : [],
    );
    expect(items).toEqual([
      { app: thanks, since: "2026-12-07", message: "Send a thank-you note" },
      { app: automatic, since: "2026-12-08", message: null },
      { app: undated, since: "2026-12-09", message: "" },
    ]);
  });
});

describe("todayItems", () => {
  it("lists what asks for the user today, in order", () => {
    const later = interview("2026-12-09T15:00:00Z", 2);
    const past = interview("2026-12-08T09:00:00Z");
    const tomorrow = interview("2026-12-10T09:00:00Z");
    const apps = [
      app("saved", { deadline: "2026-12-09" }),
      app("saved", { deadline: "2026-12-10" }),
      app("applied", { appliedAt: "2026-12-02" }),
      app("applied", { appliedAt: "2026-11-30" }),
      app("applied", { appliedAt: "2026-12-05" }),
      app("interview", { interviews: [later, past, tomorrow] }),
      app("offer"),
    ];
    const kinds = todayItems(apps, clock).map((item) => item.kind);
    expect(kinds).toEqual([
      "interview",
      "offer",
      "logInterview",
      "followUp",
      "followUp",
      "deadline",
    ]);
  });

  it("puts the oldest follow-up first", () => {
    const recent = app("applied", { appliedAt: "2026-12-02" });
    const old = app("applied", { appliedAt: "2026-11-20" });
    const items = todayItems([recent, old], clock);
    expect(items.map((item) => item.kind === "followUp" && item.app)).toEqual([
      old,
      recent,
    ]);
  });

  it("is empty on a quiet day", () => {
    expect(todayItems([app("saved"), app("rejected")], clock)).toEqual([]);
  });
});

describe("nextInterviews", () => {
  it("lists the next ones after today, soonest first, up to the limit", () => {
    const today = interview("2026-12-09T16:00:00Z");
    const friday = interview("2026-12-11T08:00:00Z");
    const thursday = interview("2026-12-10T08:00:00Z");
    const later = interview("2026-12-20T08:00:00Z");
    const cancelled = interview("2026-12-10T07:00:00Z", 0, "cancelled");
    const apps = [
      app("interview", { interviews: [today, friday, cancelled] }),
      app("interview", { interviews: [later, thursday] }),
    ];
    expect(
      nextInterviews(apps, clock, 2).map((item) => item.interview.id),
    ).toEqual([thursday.id, friday.id]);
  });

  it("uses the user's day: 23:30 in Madrid is still today", () => {
    const late = interview("2026-12-09T22:30:00Z");
    expect(
      nextInterviews([app("interview", { interviews: [late] })], clock, 3),
    ).toEqual([]);
  });
});

describe("conversion", () => {
  const now = clock.now;
  const tz = clock.timeZone;

  it("has no rates before anything was sent", () => {
    const result = conversion([app("saved")], now, tz);
    expect(result.counts.sent).toBe(0);
    expect(result.response.value).toBe(null);
    expect(result.passed.value).toBe(null);
  });

  it("counts answers, interviews and offers over sent applications", () => {
    const apps = [
      app("applied", { appliedAt: "2026-11-01" }),
      app("rejected", {
        appliedAt: "2026-11-01",
        history: path(
          ["applied", "2026-11-01T09:00:00Z"],
          ["rejected", "2026-11-05T09:00:00Z"],
        ),
      }),
      app("interview", {
        history: path(
          ["applied", "2026-11-02T09:00:00Z"],
          ["interview", "2026-11-10T09:00:00Z"],
        ),
      }),
      app("offer", {
        appliedAt: "2026-11-03",
        history: path(
          ["applied", "2026-11-03T09:00:00Z"],
          ["interview", "2026-11-10T09:00:00Z"],
          ["offer", "2026-11-20T09:00:00Z"],
        ),
      }),
      // Discarded before sending: not part of the funnel.
      app("rejected", {
        history: path(
          ["saved", "2026-11-01T09:00:00Z"],
          ["rejected", "2026-11-02T09:00:00Z"],
        ),
      }),
    ];
    const result = conversion(apps, now, tz);
    expect(result.counts).toEqual({
      sent: 4,
      answered: 3,
      interviewed: 2,
      offers: 1,
    });
    expect(result.response.value).toBe(0.75);
    expect(result.interview.value).toBe(0.5);
    expect(result.offer.value).toBe(0.25);
  });

  it("looks only at what had happened by the given moment", () => {
    const apps = [
      app("interview", {
        appliedAt: "2026-11-01",
        history: path(
          ["applied", "2026-11-01T09:00:00Z"],
          ["interview", "2026-12-01T09:00:00Z"],
        ),
      }),
      app("applied", { appliedAt: "2026-12-05" }),
    ];
    const before = conversion(apps, new Date("2026-11-20T00:00:00Z"), tz);
    expect(before.counts).toEqual({
      sent: 1,
      answered: 0,
      interviewed: 0,
      offers: 0,
    });
    const after = conversion(apps, now, tz);
    expect(after.counts).toEqual({
      sent: 2,
      answered: 1,
      interviewed: 1,
      offers: 0,
    });
  });

  it("passes an interview followed by another round or an offer", () => {
    const first = interview("2026-11-10T09:00:00Z", 0, "done");
    const second = interview("2026-11-20T09:00:00Z", 0, "done");
    const lost = interview("2026-11-12T09:00:00Z", 0, "done");
    const waiting = interview("2026-12-01T09:00:00Z", 0, "done");
    const apps = [
      // Two rounds, then an offer: both passed.
      app("offer", {
        appliedAt: "2026-11-01",
        interviews: [second, first],
        history: path(
          ["applied", "2026-11-01T09:00:00Z"],
          ["interview", "2026-11-05T09:00:00Z"],
          ["offer", "2026-11-25T09:00:00Z"],
        ),
      }),
      // Rejected after its only round: failed.
      app("rejected", {
        appliedAt: "2026-11-01",
        interviews: [lost],
        history: path(
          ["applied", "2026-11-01T09:00:00Z"],
          ["interview", "2026-11-05T09:00:00Z"],
          ["rejected", "2026-11-15T09:00:00Z"],
        ),
      }),
      // No answer yet: out of the rate.
      app("interview", {
        appliedAt: "2026-11-01",
        interviews: [waiting],
        history: path(
          ["applied", "2026-11-01T09:00:00Z"],
          ["interview", "2026-11-25T09:00:00Z"],
        ),
      }),
    ];
    expect(conversion(apps, now, tz).passed).toEqual({
      part: 2,
      whole: 3,
      value: 2 / 3,
    });
  });
});

describe("metricTrends", () => {
  it("compares each rate with a month ago, in points", () => {
    const apps = [
      app("rejected", {
        appliedAt: "2026-10-01",
        history: path(
          ["applied", "2026-10-01T09:00:00Z"],
          ["rejected", "2026-10-05T09:00:00Z"],
        ),
      }),
      app("applied", { appliedAt: "2026-10-02" }),
      app("interview", {
        appliedAt: "2026-11-25",
        history: path(
          ["applied", "2026-11-25T09:00:00Z"],
          ["interview", "2026-12-01T09:00:00Z"],
        ),
      }),
      app("interview", {
        appliedAt: "2026-11-25",
        history: path(
          ["applied", "2026-11-25T09:00:00Z"],
          ["interview", "2026-12-02T09:00:00Z"],
        ),
      }),
    ];
    const trends = metricTrends(apps, clock);
    // A month ago: 1 answer of 2 sent. Now: 3 of 4.
    expect(trends.response.value).toBe(0.75);
    expect(trends.response.delta).toBe(25);
    expect(trends.interview.delta).toBe(50);
    // No interview result known on either side.
    expect(trends.passed.delta).toBe(null);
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

describe("partOfDay", () => {
  it.each([
    ["2026-12-09T07:00:00Z", "morning"],
    ["2026-12-09T11:00:00Z", "afternoon"],
    ["2026-12-09T19:30:00Z", "evening"],
  ])("at %s in Madrid it is %s", (iso, part) => {
    expect(partOfDay({ ...clock, now: new Date(iso) })).toBe(part);
  });
});
