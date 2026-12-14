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
import { useMemo, useRef, useState, useTransition } from "react";

import { CompanyLogo } from "@/components/companies/company-logo";
import { ConfirmDelete } from "@/components/shared/confirm-delete";
import { FormMessage } from "@/components/shared/form-message";
import { IconButton } from "@/components/shared/icon-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  const [confirmAll, setConfirmAll] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);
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

  /** Confirmed in the dialog: nothing moves until the server agrees. */
  const markAllDone = async () => {
    const targets = due;
    const result = await markAlertsDone(targets.map(refOf));
    if (!result.ok) return errorText(result.error);
    const ids = new Set(targets.map((item) => item.id));
    setItems((list) =>
      list.map((item) =>
        ids.has(item.id) ? { ...item, status: "done" } : item,
      ),
    );
    // Its button is gone: focus goes back to the bell.
    return undefined;
  };

  const badge = due.length;

  return (
    <Popover
      open={open}
      // Stays open behind the confirmation, so the alerts are seen moving.
      onOpenChange={(next) => (next || !confirmAll) && setOpen(next)}
    >
      <PopoverTrigger asChild>
        <Button
          ref={bellRef}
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
              onClick={() => {
                setError(undefined);
                setConfirmAll(true);
              }}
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
                  {...{ now, timeZone, act, close: () => setOpen(false) }}
                />
                <Group
                  label={t("groups.today")}
                  items={groups.today}
                  {...{ now, timeZone, act, close: () => setOpen(false) }}
                />
                <Group
                  label={t("groups.upcoming")}
                  items={groups.upcoming}
                  {...{ now, timeZone, act, close: () => setOpen(false) }}
                />
              </>
            )
          ) : groups.done.length === 0 ? (
            <Empty icon={Clock} text={t("emptyDone")} />
          ) : (
            <Group
              items={groups.done}
              {...{ now, timeZone, act, close: () => setOpen(false) }}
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
      <ConfirmDelete
        open={confirmAll}
        onOpenChange={setConfirmAll}
        returnFocusTo={bellRef}
        tone="default"
        title={t("markAllTitle")}
        description={t("markAllBody", { count: due.length })}
        confirmLabel={t("markAllConfirm")}
        pendingLabel={t("markAllPending")}
        cancelLabel={t("markAllCancel")}
        onConfirm={markAllDone}
      />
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
}: { item: AlertItem } & RowProps) {
  const t = useTranslations("alerts");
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
    <li className="flex items-start gap-3 px-4 py-3">
      <CompanyLogo name={app.company.name} logo={app.company.logo} size="xs" />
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
          <span className={cn("font-medium", when.className)}>{when.text}</span>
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton label={t("more", { text })}>
                  <MoreHorizontal aria-hidden />
                </IconButton>
              </DropdownMenuTrigger>
              {/* To the left of the button, over the list: there is always
                  room on that side, so it never flips. Near the bottom of the
                  screen it only slides up enough not to be cut off. Each
                  option stays on one line. */}
              <DropdownMenuContent
                side="left"
                align="start"
                sideOffset={6}
                collisionPadding={8}
                className="w-max whitespace-nowrap"
              >
                <DropdownMenuLabel className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
                  {t("snooze")}
                </DropdownMenuLabel>
                {SNOOZE_DAYS.map((d: SnoozeDays) => (
                  <DropdownMenuItem
                    key={d}
                    onSelect={() => act(item, { kind: "snooze", days: d })}
                  >
                    <Clock aria-hidden />
                    {t(`snoozeFor.${d}`)}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => act(item, { kind: "dismiss" })}
                >
                  <X aria-hidden />
                  {t("dismiss")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
    </li>
  );
}
