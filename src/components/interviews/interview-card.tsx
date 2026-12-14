"use client";

import {
  Ban,
  Building2,
  Check,
  ListChecks,
  NotebookPen,
  Pencil,
  Phone,
  Trash2,
  UserRound,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { InterviewForm } from "@/components/interviews/interview-form";
import { InterviewNote } from "@/components/interviews/interview-note";
import { ConfirmDelete } from "@/components/shared/confirm-delete";
import { FormDialog } from "@/components/shared/form-dialog";
import { IconButton } from "@/components/shared/icon-button";
import {
  LocalDateTime,
  useBrowserTimeZone,
} from "@/components/shared/local-date-time";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import type { NoteMoment } from "@/lib/interview-notes";
import { cn } from "@/lib/utils";
import type { InterviewInput } from "@/lib/validations/interview";
import type { InterviewSummary } from "@/server/applications/detail";
import { deleteInterview } from "@/server/interviews/actions";

const FORMAT_ICON = { video: Video, phone: Phone, onsite: Building2 } as const;

/**
 * One interview. `confirm`: its date passed and it needs a result; `upcoming`:
 * still ahead (`next` is the closest one); `past`: done or cancelled.
 */
export function InterviewCard({
  applicationId,
  interview,
  contacts,
  now,
  variant,
  next,
  onSaved,
  onNote,
  onResult,
  onDeleted,
}: {
  applicationId: string;
  interview: InterviewSummary;
  contacts: string[];
  now: Date;
  variant: "confirm" | "upcoming" | "past";
  next: boolean;
  onSaved: (id: string, saved: InterviewInput) => void;
  onNote: (moment: NoteMoment, text: string) => void;
  onResult: (result: "done" | "cancelled") => void;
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
  const cancelled = interview.status === "cancelled";
  const FormatIcon = interview.format ? FORMAT_ICON[interview.format] : null;

  return (
    <li
      className={cn(
        "grid grid-cols-1 gap-3 p-4",
        next && "bg-status-interview-subtle",
        cancelled && "opacity-70",
      )}
    >
      <div className="flex items-start gap-4">
        <DateTile value={interview.scheduledAt} cancelled={cancelled} />

        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h3
              className={cn(
                "truncate font-medium",
                cancelled && "line-through decoration-1",
              )}
            >
              {type}
            </h3>
            <span
              className={cn(
                "shrink-0 font-mono text-xs font-medium",
                variant === "confirm" && "text-destructive",
                variant === "upcoming" && "text-status-interview",
                variant === "past" &&
                  (cancelled ? "text-status-rejected" : "text-status-offer"),
              )}
            >
              {variant === "past"
                ? [
                    tStatus(interview.status),
                    interview.scheduledAt &&
                      !cancelled &&
                      format.relativeTime(new Date(interview.scheduledAt), now),
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : variant === "confirm"
                  ? t("pending")
                  : interview.scheduledAt &&
                    format.relativeTime(new Date(interview.scheduledAt), now)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {interview.scheduledAt && (
              <span className="font-mono">
                <LocalDateTime
                  value={interview.scheduledAt}
                  options={{ hour: "2-digit", minute: "2-digit" }}
                />
              </span>
            )}
            {FormatIcon && interview.format && (
              <span className="inline-flex items-center gap-1.5">
                <FormatIcon className="size-3.5" aria-hidden />
                {tFormat(interview.format)}
              </span>
            )}
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <UserRound className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">
                {interview.interviewer ?? t("noInterviewer")}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Ahead: what will be covered. Behind: that, plus what was covered. */}
      {(variant !== "past" || interview.notes.before) && (
        <InterviewNote
          interviewId={interview.id}
          moment="before"
          type={type}
          text={interview.notes.before}
          formattedId={interview.formattedNotes.before}
          onSaved={(text) => onNote("before", text)}
        />
      )}
      {variant === "past" && (!cancelled || interview.notes.after) && (
        <InterviewNote
          interviewId={interview.id}
          moment="after"
          type={type}
          text={interview.notes.after}
          formattedId={interview.formattedNotes.after}
          onSaved={(text) => onNote("after", text)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {variant === "upcoming" && (
            <Button asChild size="sm">
              <Link href={`/interviews/${interview.id}/prep`}>
                <ListChecks aria-hidden />
                {t("prepare")}
                <span className="sr-only">: {type}</span>
              </Link>
            </Button>
          )}
          {variant !== "upcoming" && !cancelled && (
            <Button
              asChild
              size="sm"
              variant={variant === "confirm" ? "default" : "outline"}
              className={cn(variant !== "confirm" && "surface")}
            >
              <Link href={`/interviews/${interview.id}/log`}>
                <NotebookPen aria-hidden />
                {variant === "confirm" ? t("logInterview") : t("editLog")}
                <span className="sr-only">: {type}</span>
              </Link>
            </Button>
          )}
          {variant !== "past" && (
            <>
              {/* An interview still ahead can't be done yet. */}
              {variant === "confirm" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="surface"
                  onClick={() => onResult("done")}
                >
                  <Check aria-hidden />
                  {t("markDone")}
                  <span className="sr-only">: {type}</span>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="surface"
                onClick={() => onResult("cancelled")}
              >
                <Ban aria-hidden />
                {t("markCancelled")}
                <span className="sr-only">: {type}</span>
              </Button>
            </>
          )}
        </div>
        <div className="ml-auto flex items-center gap-0.5">
          <FormDialog
            size="wide"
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
      </div>
    </li>
  );
}

/** Calendar-like tile: weekday, day and month in the user's time zone. */
function DateTile({
  value,
  cancelled,
}: {
  value: string | null;
  cancelled: boolean;
}) {
  const format = useFormatter();
  const timeZone = useBrowserTimeZone();
  const part = (options: {
    weekday?: "short";
    day?: "numeric";
    month?: "short";
  }) =>
    value
      ? format.dateTime(new Date(value), {
          ...options,
          ...(timeZone && { timeZone }),
        })
      : "—";

  return (
    <time
      dateTime={value ?? undefined}
      className={cn(
        "grid w-14 shrink-0 justify-items-center rounded-lg border surface py-1.5 leading-tight",
        cancelled && "text-muted-foreground",
      )}
    >
      <span className="text-2xs text-muted-foreground">
        {part({ weekday: "short" })}
      </span>
      <span className="text-xl font-semibold">{part({ day: "numeric" })}</span>
      <span className="text-2xs text-muted-foreground">
        {part({ month: "short" })}
      </span>
    </time>
  );
}
