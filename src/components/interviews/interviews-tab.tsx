"use client";

import { Check, Pencil, Plus, Trash2, Video } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useRef, useState, useTransition } from "react";

import { InterviewForm } from "@/components/interviews/interview-form";
import { ConfirmDelete } from "@/components/shared/confirm-delete";
import { Stat } from "@/components/shared/detail-blocks";
import { EmptyState } from "@/components/shared/empty-state";
import { FormDialog } from "@/components/shared/form-dialog";
import { IconButton } from "@/components/shared/icon-button";
import { LocalDateTime } from "@/components/shared/local-date-time";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { needsResult, splitInterviews } from "@/lib/interviews";
import { cn } from "@/lib/utils";
import type { InterviewInput } from "@/lib/validations/interview";
import type { InterviewSummary } from "@/server/applications/detail";
import {
  deleteInterview,
  markInterviewDone,
} from "@/server/interviews/actions";

// Full class names so Tailwind can see them.
const STATUS_CLASS: Record<InterviewSummary["status"], string> = {
  scheduled: "text-status-interview",
  done: "text-status-offer",
  cancelled: "text-status-rejected",
};
const COLUMNS = 7;

/**
 * Interviews tab of an application: totals, upcoming interviews first and the
 * past ones below, with the popup to schedule or edit one.
 */
export function InterviewsTab({
  applicationId,
  interviews,
  contacts,
  now: nowIso,
}: {
  applicationId: string;
  interviews: InterviewSummary[];
  contacts: string[];
  now: string;
}) {
  const t = useTranslations("interviews");
  const errorText = useErrorText("interviews.errors");
  const format = useFormatter();
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  // Local copy so a change shows at once; a fresh server list replaces it.
  const [items, setItems] = useState(interviews);
  const [source, setSource] = useState(interviews);
  if (interviews !== source) {
    setSource(interviews);
    setItems(interviews);
  }
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();

  const { upcoming, past } = splitInterviews(items, now);
  const count = (status: InterviewSummary["status"]) =>
    items.filter((item) => item.status === status).length;

  const save = (id: string, saved: InterviewInput) =>
    setItems((list) => [
      ...list.filter((item) => item.id !== id),
      { id, ...saved },
    ]);
  const markDone = (id: string) => {
    const previous = items;
    setError(undefined);
    setItems(
      items.map((item) =>
        item.id === id ? { ...item, status: "done" } : item,
      ),
    );
    startTransition(async () => {
      const result = await markInterviewDone(id);
      if (result.status === "error") {
        setItems(previous);
        setError(errorText(result.error));
      }
    });
  };

  const schedule = (
    <FormDialog
      wide
      title={t("form.createTitle")}
      trigger={
        <Button size="sm">
          <Plus aria-hidden />
          {t("form.create")}
        </Button>
      }
    >
      {(close) => (
        <InterviewForm
          applicationId={applicationId}
          contacts={contacts}
          onCancel={close}
          onSaved={(id, saved) => {
            save(id, saved);
            close();
          }}
        />
      )}
    </FormDialog>
  );

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Video}
        title={t("empty.title")}
        description={t("empty.body")}
        action={schedule}
      />
    );
  }

  const rows = (list: InterviewSummary[]) =>
    list.map((interview) => (
      <InterviewRow
        key={interview.id}
        applicationId={applicationId}
        interview={interview}
        contacts={contacts}
        now={now}
        onSaved={save}
        onDone={() => markDone(interview.id)}
        onDeleted={() =>
          setItems((all) => all.filter((item) => item.id !== interview.id))
        }
      />
    ));
  const nextAt = upcoming[0]?.scheduledAt;

  return (
    <section
      aria-label={t("label")}
      className="overflow-hidden rounded-xl border surface"
    >
      <dl className="grid grid-cols-2 border-b sm:grid-cols-4">
        <Stat label={t("stats.next")}>
          <span
            className={cn(
              "block truncate text-sm",
              !nextAt && "text-muted-foreground",
            )}
          >
            {nextAt
              ? format.relativeTime(new Date(nextAt), now)
              : t("stats.none")}
          </span>
        </Stat>
        <Stat label={t("stats.scheduled")}>
          <span className="font-mono text-sm">{count("scheduled")}</span>
        </Stat>
        <Stat label={t("stats.done")}>
          <span className="font-mono text-sm">{count("done")}</span>
        </Stat>
        <Stat label={t("stats.cancelled")}>
          <span className="font-mono text-sm">{count("cancelled")}</span>
        </Stat>
      </dl>

      <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
        <h2 className="text-sm font-medium">{t("title")}</h2>
        {schedule}
      </div>
      {error && (
        <p role="alert" className="border-b px-4 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <Table aria-label={t("label")}>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">{t("columns.date")}</TableHead>
            <TableHead className="hidden md:table-cell">
              {t("columns.when")}
            </TableHead>
            <TableHead>{t("columns.type")}</TableHead>
            <TableHead className="hidden lg:table-cell">
              {t("columns.format")}
            </TableHead>
            <TableHead className="hidden lg:table-cell">
              {t("columns.interviewer")}
            </TableHead>
            <TableHead>{t("columns.status")}</TableHead>
            <TableHead className="pr-4">
              <span className="sr-only">{t("columns.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <GroupRow label={t("upcoming")} count={upcoming.length} />
          {upcoming.length > 0 ? (
            rows(upcoming)
          ) : (
            <TableRow>
              <TableCell
                colSpan={COLUMNS}
                className="px-4 text-muted-foreground"
              >
                {t("upcomingEmpty")}
              </TableCell>
            </TableRow>
          )}
          {past.length > 0 && (
            <>
              <GroupRow label={t("past")} count={past.length} />
              {rows(past)}
            </>
          )}
        </TableBody>
      </Table>
    </section>
  );
}

function GroupRow({ label, count }: { label: string; count: number }) {
  return (
    <TableRow className="bg-foreground/5 hover:bg-foreground/5">
      <TableHead
        scope="rowgroup"
        colSpan={COLUMNS}
        className="h-8 px-4 text-xs text-muted-foreground"
      >
        {label} <span className="font-mono">{count}</span>
      </TableHead>
    </TableRow>
  );
}

function InterviewRow({
  applicationId,
  interview,
  contacts,
  now,
  onSaved,
  onDone,
  onDeleted,
}: {
  applicationId: string;
  interview: InterviewSummary;
  contacts: string[];
  now: Date;
  onSaved: (id: string, saved: InterviewInput) => void;
  onDone: () => void;
  onDeleted: () => void;
}) {
  const t = useTranslations("interviews");
  const tType = useTranslations("enums.interviewType");
  const tFormat = useTranslations("enums.interviewFormat");
  const tStatus = useTranslations("enums.interviewStatus");
  const errorText = useErrorText("interviews.errors");
  const format = useFormatter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Focus goes back to the trash button if the user cancels.
  const deleteRef = useRef<HTMLButtonElement>(null);

  const type = interview.type ? tType(interview.type) : t("untyped");
  const pending = needsResult(interview, now);
  const none = (
    <span className="text-muted-foreground">
      <span aria-hidden>—</span>
      <span className="sr-only">{t("noData")}</span>
    </span>
  );

  return (
    <TableRow>
      <TableCell className="pl-4 font-medium">
        {interview.scheduledAt ? (
          <LocalDateTime
            value={interview.scheduledAt}
            options={{
              weekday: "short",
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }}
          />
        ) : (
          none
        )}
      </TableCell>
      <TableCell className="hidden text-muted-foreground md:table-cell">
        {interview.scheduledAt
          ? format.relativeTime(new Date(interview.scheduledAt), now)
          : none}
      </TableCell>
      <TableCell>{type}</TableCell>
      <TableCell className="hidden text-muted-foreground lg:table-cell">
        {interview.format ? tFormat(interview.format) : none}
      </TableCell>
      <TableCell className="hidden text-muted-foreground lg:table-cell">
        {interview.interviewer ?? none}
      </TableCell>
      <TableCell>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 font-mono text-xs font-medium whitespace-nowrap",
            pending ? "text-destructive" : STATUS_CLASS[interview.status],
          )}
        >
          <span className="size-1.5 rounded-full bg-current" aria-hidden />
          {pending ? t("pending") : tStatus(interview.status)}
        </span>
      </TableCell>
      <TableCell className="pr-4">
        <div className="flex items-center justify-end gap-0.5">
          {pending && (
            <IconButton label={t("markDone", { type })} onClick={onDone}>
              <Check aria-hidden />
            </IconButton>
          )}
          <FormDialog
            wide
            title={t("form.editTitle")}
            trigger={
              <IconButton label={t("edit", { type })}>
                <Pencil aria-hidden />
              </IconButton>
            }
          >
            {(close) => (
              <InterviewForm
                applicationId={applicationId}
                interview={interview}
                contacts={contacts}
                onCancel={close}
                onSaved={(id, saved) => {
                  onSaved(id, saved);
                  close();
                }}
              />
            )}
          </FormDialog>
          {/* Destructive but never immediate: it only opens the confirmation. */}
          <IconButton
            ref={deleteRef}
            label={t("delete.button", { type })}
            className="hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2 aria-hidden />
          </IconButton>
          <ConfirmDelete
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            returnFocusTo={deleteRef}
            title={t("delete.title", { type })}
            description={t("delete.body")}
            confirmLabel={t("delete.confirm")}
            pendingLabel={t("delete.deleting")}
            cancelLabel={t("form.cancel")}
            onConfirm={async () => {
              const result = await deleteInterview(interview.id);
              if (result.status === "error") return errorText(result.error);
              onDeleted();
            }}
          />
        </div>
      </TableCell>
    </TableRow>
  );
}
