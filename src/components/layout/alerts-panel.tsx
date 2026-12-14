"use client";

import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Clock,
  MoreHorizontal,
  RotateCcw,
  X,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { CompanyLogo } from "@/components/companies/company-logo";
import { FormMessage } from "@/components/shared/form-message";
import { IconButton } from "@/components/shared/icon-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type AlertItem,
  AUTO_PREFIX,
  daysFromToday,
  groupAlerts,
  SNOOZE_DAYS,
  type SnoozeDays,
  snoozedUntil,
} from "@/lib/alerts";
import { cn } from "@/lib/utils";
import type { AlertChange, AlertRef } from "@/lib/validations/alert";
import { markAlertsDone, updateAlert } from "@/server/alerts/actions";
import type { AlertsData } from "@/server/alerts/queries";

const refOf = (item: AlertItem): AlertRef =>
  item.automatic
    ? { applicationId: item.app.id }
    : { id: item.id.replace(AUTO_PREFIX, "") };

/** What a change does to the alert on screen, before the server answers. */
function changed(
  item: AlertItem,
  change: AlertChange,
  now: Date,
  timeZone: string,
): AlertItem {
  switch (change.kind) {
    case "done":
      return { ...item, status: "done" };
    case "dismiss":
      return { ...item, status: "dismissed" };
    case "reopen":
      return { ...item, status: "pending" };
    case "snooze":
      return {
        ...item,
        status: "pending",
        dueAt: snoozedUntil(change.days, now, timeZone),
      };
  }
}

/**
 * Alerts panel (screen 12): the bell with its badge and a popover with
 * Pending (overdue, today, upcoming) and Done. Changes show at once and roll
 * back if the server refuses them. `data` is null while loading, or when
 * the alerts couldn't be read (`failed`).
 */
export function AlertsPanel({
  data,
  failed = false,
}: {
  data: AlertsData | null;
  failed?: boolean;
}) {
  const t = useTranslations("alerts");
  const errorText = useErrorText("alerts.errors");
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"pending" | "done">("pending");
  // The alert whose snooze options are open: one at a time.
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();

  // Local copy so a change shows at once; fresh server data replaces it.
  const [items, setItems] = useState(data?.items ?? []);
  const [source, setSource] = useState(data);
  if (data !== source) {
    setSource(data);
    setItems(data?.items ?? []);
  }

  const now = useMemo(() => (data ? new Date(data.now) : new Date()), [data]);
  const timeZone = data?.timeZone ?? "UTC";
  const groups = groupAlerts(items, now, timeZone);
  const due = [...groups.overdue, ...groups.today];
  const pendingCount = due.length + groups.upcoming.length;

  const act = (item: AlertItem, change: AlertChange) => {
    setError(undefined);
    setItems((list) =>
      list.map((other) =>
        other.id === item.id ? changed(other, change, now, timeZone) : other,
      ),
    );
    startTransition(async () => {
      const result = await updateAlert(refOf(item), change);
      // Undo only this alert: others changed meanwhile keep their change.
      if (!result.ok) {
        setItems((list) =>
          list.map((other) => (other.id === item.id ? item : other)),
        );
        setError(errorText(result.error));
      }
    });
  };

  const markAllDone = () => {
    const targets = due;
    const ids = new Set(targets.map((item) => item.id));
    setError(undefined);
    setItems((list) =>
      list.map((item) =>
        ids.has(item.id) ? { ...item, status: "done" } : item,
      ),
    );
    startTransition(async () => {
      const result = await markAlertsDone(targets.map(refOf));
      if (!result.ok) {
        setItems((list) =>
          list.map(
            (item) => targets.find((target) => target.id === item.id) ?? item,
          ),
        );
        setError(errorText(result.error));
      }
    });
  };

  const badge = due.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            badge > 0 ? t("bellWithCount", { count: badge }) : t("bell")
          }
        >
          <Bell aria-hidden />
          {badge > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-2xs leading-none font-medium text-primary-foreground tabular-nums"
              aria-hidden
            >
              {badge > 9 ? "9+" : badge}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t("title")}
        className="w-96 max-w-(--radix-popover-content-available-width) gap-0 p-0"
      >
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-medium">{t("title")}</h2>
          {tab === "pending" && due.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="-mr-2 text-muted-foreground"
              onClick={markAllDone}
            >
              <CheckCheck aria-hidden />
              {t("markAllDone")}
            </Button>
          )}
        </div>

        <div
          role="tablist"
          aria-label={t("tabsLabel")}
          className="flex gap-1 border-b px-3 py-2"
        >
          {(["pending", "done"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={`alerts-tab-${value}`}
              aria-selected={tab === value}
              aria-controls="alerts-tabpanel"
              onClick={() => setTab(value)}
              className={cn(
                "rounded-md px-2.5 py-1 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring",
                tab === value
                  ? "bg-foreground/10 font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {value === "pending"
                ? t("tabs.pending", { count: pendingCount })
                : t("tabs.done", { count: groups.done.length })}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id="alerts-tabpanel"
          aria-labelledby={`alerts-tab-${tab}`}
          className="max-h-112 scrollbar-none overflow-y-auto"
        >
          {error && (
            <div className="px-4 pt-3">
              <FormMessage message={error} />
            </div>
          )}
          {failed ? (
            <Empty icon={BellOff} text={t("loadFailed")} />
          ) : !data ? (
            <div className="grid gap-3 p-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : tab === "pending" ? (
            pendingCount === 0 ? (
              <Empty icon={Check} text={t("emptyPending")} />
            ) : (
              <>
                <Group
                  label={t("groups.overdue")}
                  items={groups.overdue}
                  {...{
                    now,
                    timeZone,
                    act,
                    close: () => setOpen(false),
                    expanded,
                    setExpanded,
                  }}
                />
                <Group
                  label={t("groups.today")}
                  items={groups.today}
                  {...{
                    now,
                    timeZone,
                    act,
                    close: () => setOpen(false),
                    expanded,
                    setExpanded,
                  }}
                />
                <Group
                  label={t("groups.upcoming")}
                  items={groups.upcoming}
                  {...{
                    now,
                    timeZone,
                    act,
                    close: () => setOpen(false),
                    expanded,
                    setExpanded,
                  }}
                />
              </>
            )
          ) : groups.done.length === 0 ? (
            <Empty icon={Clock} text={t("emptyDone")} />
          ) : (
            <Group
              items={groups.done}
              {...{
                now,
                timeZone,
                act,
                close: () => setOpen(false),
                expanded,
                setExpanded,
              }}
            />
          )}
        </div>

        <div className="border-t px-4 py-2.5">
          <Link
            href="/calendar"
            onClick={() => setOpen(false)}
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("openCalendar")}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Empty({ icon: Icon, text }: { icon: typeof Bell; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="flex size-9 items-center justify-center rounded-full bg-muted">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
      </span>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

type RowProps = {
  now: Date;
  timeZone: string;
  act: (item: AlertItem, change: AlertChange) => void;
  close: () => void;
  expanded: string | null;
  setExpanded: (id: string | null) => void;
};

function Group({
  label,
  items,
  ...props
}: { label?: string; items: AlertItem[] } & RowProps) {
  if (items.length === 0) return null;
  return (
    <section>
      {label && (
        <h3 className="px-4 pt-3 pb-1 font-mono text-2xs tracking-wide text-muted-foreground uppercase">
          {label} · {items.length}
        </h3>
      )}
      <ul className="divide-y">
        {items.map((item) => (
          <AlertRowView key={item.id} item={item} {...props} />
        ))}
      </ul>
    </section>
  );
}

function AlertRowView({
  item,
  now,
  timeZone,
  act,
  close,
  expanded,
  setExpanded,
}: { item: AlertItem } & RowProps) {
  const t = useTranslations("alerts");
  const open = expanded === item.id;
  const optionsId = `alert-options-${item.id}`;
  const optionsRef = useRef<HTMLDivElement>(null);
  // Bring the options into view when they open on the last alert.
  useEffect(() => {
    if (open) optionsRef.current?.scrollIntoView({ block: "nearest" });
  }, [open]);
  const { app } = item;
  const text =
    item.message ||
    (item.type === "follow_up"
      ? t("defaults.followUp", { company: app.company.name })
      : item.type === "interview_reminder"
        ? t("defaults.interviewReminder", { company: app.company.name })
        : t("defaults.custom", { company: app.company.name }));

  const days =
    item.dueAt === null ? null : daysFromToday(item.dueAt, now, timeZone);
  const pending = item.status === "pending";
  // Plain colored text, never a chip.
  const when =
    days === null
      ? { text: t("when.noDate"), className: "text-muted-foreground" }
      : !pending
        ? {
            text: t("when.on", { date: new Date(item.dueAt as string) }),
            className: "text-muted-foreground",
          }
        : days < 0
          ? {
              text: t("when.overdue", { days: -days }),
              className: "text-destructive",
            }
          : days === 0
            ? { text: t("when.today"), className: "text-status-interview" }
            : {
                text: t("when.inDays", { days }),
                className: "text-muted-foreground",
              };

  return (
    <li className="grid gap-2 px-4 py-3">
      <div className="flex items-start gap-3">
        <CompanyLogo
          name={app.company.name}
          logo={app.company.logo}
          size="xs"
        />
        <Link
          href={`/applications/${app.id}`}
          onClick={close}
          className="grid min-w-0 flex-1 gap-0.5 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "text-sm leading-snug",
              !pending && "text-muted-foreground line-through",
            )}
          >
            {text}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {app.company.name} · {app.roleTitle}
          </span>
          <span className="text-xs">
            <span className={cn("font-medium", when.className)}>
              {when.text}
            </span>
            {item.automatic && (
              <span className="text-muted-foreground"> · {t("automatic")}</span>
            )}
          </span>
        </Link>

        <div className="flex shrink-0 items-center">
          {pending ? (
            <>
              <IconButton
                label={t("done", { text })}
                onClick={() => act(item, { kind: "done" })}
              >
                <Check aria-hidden />
              </IconButton>
              <IconButton
                label={t("more", { text })}
                aria-expanded={open}
                aria-controls={optionsId}
                className={cn(open && "bg-foreground/10 text-foreground")}
                onClick={() => setExpanded(open ? null : item.id)}
              >
                <MoreHorizontal aria-hidden />
              </IconButton>
            </>
          ) : (
            <IconButton
              label={t("reopen", { text })}
              onClick={() => act(item, { kind: "reopen" })}
            >
              <RotateCcw aria-hidden />
            </IconButton>
          )}
        </div>
      </div>

      {/* Inside the alert, not a floating menu: always in the same place,
          and never cut off by the edge of the screen. */}
      {pending && open && (
        <div
          ref={optionsRef}
          id={optionsId}
          role="group"
          aria-label={t("more", { text })}
          className="ml-8 flex flex-wrap items-center gap-1.5"
        >
          <span className="mr-1 font-mono text-2xs tracking-wide text-muted-foreground uppercase">
            {t("snooze")}
          </span>
          {SNOOZE_DAYS.map((d: SnoozeDays) => (
            <Button
              key={d}
              variant="outline"
              size="xs"
              className="surface whitespace-nowrap"
              onClick={() => {
                setExpanded(null);
                act(item, { kind: "snooze", days: d });
              }}
            >
              <Clock aria-hidden />
              {t(`snoozeFor.${d}`)}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="xs"
            className="whitespace-nowrap text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => {
              setExpanded(null);
              act(item, { kind: "dismiss" });
            }}
          >
            <X aria-hidden />
            {t("dismiss")}
          </Button>
        </div>
      )}
    </li>
  );
}
