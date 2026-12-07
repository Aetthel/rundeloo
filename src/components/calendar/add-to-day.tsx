"use client";

import { BellRing, CalendarClock, Plus, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useRef, useState } from "react";

import { MENU } from "@/components/applications/shared";
import { InterviewForm } from "@/components/interviews/interview-form";
import { DatePicker } from "@/components/shared/date-picker";
import { FieldShell, FormField } from "@/components/shared/form-field";
import { FormDialog } from "@/components/shared/form-dialog";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ApplicationStatus } from "@/lib/constants";
import { type FormState, IDLE } from "@/lib/form-state";
import { FOLLOW_UP_NOTE_MAX } from "@/lib/validations/calendar";
import { createFollowUp, setDeadline } from "@/server/calendar/actions";

export type ApplicationOption = {
  id: string;
  label: string;
  status: ApplicationStatus;
};

type Kind = "interview" | "followUp" | "deadline";

/**
 * "+ Add to this day" (screen 11): schedule an interview, add a follow-up or
 * set a deadline, always for one of the user's applications. The calendar
 * reloads its data after saving.
 */
export function AddToDay({
  day,
  applications,
}: {
  day: string;
  applications: ApplicationOption[];
}) {
  const t = useTranslations("calendar.add");
  const router = useRouter();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<Kind | null>(null);

  const close = () => setOpen(null);
  const saved = () => {
    close();
    router.refresh();
  };
  const items: { kind: Kind; icon: typeof Video }[] = [
    { kind: "interview", icon: Video },
    { kind: "followUp", icon: BellRing },
    { kind: "deadline", icon: CalendarClock },
  ];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={trigger} variant="outline" className="w-full">
            <Plus aria-hidden />
            {t("trigger")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-(--radix-dropdown-menu-trigger-width)"
        >
          {items.map(({ kind, icon: Icon }) => (
            <DropdownMenuItem key={kind} onSelect={() => setOpen(kind)}>
              <Icon aria-hidden />
              {t(kind)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {items.map(({ kind }) => (
        <FormDialog
          key={kind}
          open={open === kind}
          onOpenChange={(next) => !next && close()}
          returnFocusTo={trigger}
          title={t(kind)}
          wide={kind === "interview"}
        >
          {() =>
            applications.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("noApplications")}
              </p>
            ) : kind === "interview" ? (
              <InterviewDialog
                day={day}
                applications={applications}
                onCancel={close}
                onSaved={saved}
              />
            ) : (
              <DayForm
                kind={kind}
                day={day}
                applications={
                  kind === "deadline"
                    ? applications.filter(
                        (app) =>
                          app.status === "saved" || app.status === "applied",
                      )
                    : applications
                }
                onCancel={close}
                onSaved={saved}
              />
            )
          }
        </FormDialog>
      ))}
    </>
  );
}

function ApplicationSelect({
  applications,
  value,
  onChange,
  error,
  hint,
}: {
  applications: ApplicationOption[];
  value: string;
  onChange?: (value: string) => void;
  error?: string;
  hint?: string;
}) {
  const t = useTranslations("calendar.add");
  return (
    <FieldShell
      name="applicationId"
      label={t("application")}
      required
      error={error}
      hint={hint}
    >
      {(control) => (
        <Select
          name="applicationId"
          required
          value={value || undefined}
          onValueChange={onChange}
        >
          <SelectTrigger
            id={control.id}
            aria-invalid={control["aria-invalid"]}
            aria-describedby={control["aria-describedby"]}
            className="w-full"
          >
            <SelectValue placeholder={t("applicationPlaceholder")} />
          </SelectTrigger>
          <SelectContent {...MENU}>
            {applications.map((app) => (
              <SelectItem key={app.id} value={app.id}>
                {app.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </FieldShell>
  );
}

/** Pick the application first; then the usual interview form, on this day. */
function InterviewDialog({
  day,
  applications,
  onCancel,
  onSaved,
}: {
  day: string;
  applications: ApplicationOption[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [applicationId, setApplicationId] = useState("");
  return (
    <div className="grid gap-4">
      <ApplicationSelect
        applications={applications}
        value={applicationId}
        onChange={setApplicationId}
      />
      {applicationId && (
        <InterviewForm
          key={applicationId}
          applicationId={applicationId}
          defaultDate={day}
          contacts={[]}
          onCancel={onCancel}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}

/** Follow-up or deadline: application, day and (follow-ups) a short note. */
function DayForm({
  kind,
  day: initialDay,
  applications,
  onCancel,
  onSaved,
}: {
  kind: "followUp" | "deadline";
  day: string;
  applications: ApplicationOption[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("calendar.add");
  const errorText = useErrorText("calendar.errors");
  const [applicationId, setApplicationId] = useState("");
  const [day, setDay] = useState(initialDay);

  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      // Both share the fields this form reads: application, day and note.
      const result: FormState =
        kind === "followUp"
          ? await createFollowUp(prev, formData)
          : await setDeadline(prev, formData);
      if (result.status === "success") onSaved();
      return result;
    },
    IDLE,
  );
  const error = state.status === "error" ? state : undefined;
  const fieldError = (name: string) => errorText(error?.fieldErrors?.[name]);

  return (
    <form
      action={formAction}
      noValidate
      className="grid gap-4"
      autoComplete="off"
    >
      <FormMessage message={errorText(error?.error)} />
      <ApplicationSelect
        applications={applications}
        value={applicationId}
        onChange={setApplicationId}
        error={fieldError("applicationId")}
        hint={kind === "deadline" ? t("deadlineHint") : undefined}
      />
      <DatePicker
        name="day"
        required
        label={t("day")}
        value={day}
        onChange={setDay}
        error={fieldError("day")}
      />
      {kind === "followUp" && (
        <FormField
          name="note"
          label={t("note")}
          placeholder={t("notePlaceholder")}
          maxLength={FOLLOW_UP_NOTE_MAX}
          defaultValue={error?.values?.note ?? ""}
          error={fieldError("note")}
        />
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <div>
          <SubmitButton
            pending={pending}
            label={t("save")}
            pendingLabel={t("saving")}
          />
        </div>
      </div>
    </form>
  );
}
