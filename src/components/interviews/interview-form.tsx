"use client";

import { useTranslations } from "next-intl";
import { startTransition, useActionState, useId, useState } from "react";

import { MENU } from "@/components/applications/shared";
import { DatePicker } from "@/components/shared/date-picker";
import { FieldShell, FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toIsoDay } from "@/lib/dates";
import {
  INTERVIEW_FORMATS,
  INTERVIEW_STATUSES,
  INTERVIEW_TYPES,
  type InterviewInput,
} from "@/lib/validations/interview";
import type { InterviewSummary } from "@/server/applications/detail";
import {
  createInterview,
  type SaveInterviewState,
  updateInterview,
} from "@/server/interviews/actions";

const IDLE: SaveInterviewState = { status: "idle" };

/** HH:MM in the user's time zone. */
const timeOf = (iso: string) => {
  const date = new Date(iso);
  return [date.getHours(), date.getMinutes()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
};

/** The moment a local day and time mean, or "" when they make none. */
const momentOf = (date: string, time: string) => {
  const moment = new Date(`${date}T${time}`);
  return date && time && !Number.isNaN(moment.getTime())
    ? moment.toISOString()
    : "";
};

/** Create or edit form of an interview, inside a popup. */
export function InterviewForm({
  applicationId,
  interview,
  defaultDate,
  contacts,
  onCancel,
  onSaved,
}: {
  applicationId: string;
  interview?: InterviewSummary;
  /** YYYY-MM-DD a new interview starts on, like the day picked in the calendar. */
  defaultDate?: string;
  /** Names suggested as interviewer. */
  contacts: string[];
  onCancel: () => void;
  onSaved: (id: string, saved: InterviewInput) => void;
}) {
  const t = useTranslations("interviews.form");
  const tType = useTranslations("enums.interviewType");
  const tFormat = useTranslations("enums.interviewFormat");
  const tStatus = useTranslations("enums.interviewStatus");
  const errorText = useErrorText("interviews.errors");
  const listId = useId();
  const scheduledAt = interview?.scheduledAt;
  const [date, setDate] = useState(
    scheduledAt ? toIsoDay(new Date(scheduledAt)) : (defaultDate ?? ""),
  );

  const [state, formAction, pending] = useActionState(
    async (prev: SaveInterviewState, formData: FormData) => {
      const result = interview
        ? await updateInterview(interview.id, prev, formData)
        : await createInterview(
            applicationId,
            toIsoDay(new Date()),
            prev,
            formData,
          );
      if (result.status === "success") onSaved(result.id, result.saved);
      return result;
    },
    IDLE,
  );
  const error = state.status === "error" ? state : undefined;
  const fieldError = (name: string) => errorText(error?.fieldErrors?.[name]);

  const select = (
    name: string,
    label: string,
    options: readonly string[],
    labelOf: (option: never) => string,
    defaultValue: string | null | undefined,
    placeholder?: string,
  ) => (
    <FieldShell {...{ name, label, required: true, error: fieldError(name) }}>
      {(control) => (
        <Select name={name} required defaultValue={defaultValue ?? ""}>
          <SelectTrigger
            id={control.id}
            aria-invalid={control["aria-invalid"]}
            aria-describedby={control["aria-describedby"]}
            className="w-full"
          >
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent {...MENU}>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {labelOf(option as never)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </FieldShell>
  );

  return (
    <form
      // Not `action`: React would reset the selects after a failed submit.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        formData.set(
          "scheduledAt",
          momentOf(date, String(formData.get("time") ?? "")),
        );
        startTransition(() => formAction(formData));
      }}
      className="grid gap-4"
      autoComplete="off"
      noValidate
    >
      <FormMessage message={errorText(error?.error)} />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {select(
          "type",
          t("type"),
          INTERVIEW_TYPES,
          tType,
          interview?.type,
          t("typePlaceholder"),
        )}
        {select(
          "format",
          t("format"),
          INTERVIEW_FORMATS,
          tFormat,
          interview?.format,
          t("formatPlaceholder"),
        )}
        <DatePicker
          name="date"
          required
          label={t("date")}
          value={date}
          onChange={setDate}
          error={fieldError("date")}
        />
        <FormField
          name="time"
          type="time"
          required
          label={t("time")}
          defaultValue={scheduledAt ? timeOf(scheduledAt) : ""}
          error={fieldError("time")}
        />
        <FormField
          name="interviewer"
          label={t("interviewer")}
          placeholder={t("interviewerPlaceholder")}
          list={listId}
          maxLength={120}
          defaultValue={interview?.interviewer ?? ""}
          error={fieldError("interviewer")}
        />
        {select(
          "status",
          t("status"),
          INTERVIEW_STATUSES,
          tStatus,
          interview?.status ?? "scheduled",
        )}
      </div>
      <datalist id={listId}>
        {contacts.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <div>
          <SubmitButton
            pending={pending}
            label={interview ? t("save") : t("create")}
            pendingLabel={t("saving")}
          />
        </div>
      </div>
    </form>
  );
}
