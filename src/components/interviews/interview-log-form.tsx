"use client";

import { Ban, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { startTransition, useActionState, useState } from "react";

import { MENU } from "@/components/applications/shared";
import { FieldShell, FormTextarea } from "@/components/shared/form-field";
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
import { type ApplicationStatus, PIPELINE_FUNNEL } from "@/lib/constants";
import { type FormState, IDLE } from "@/lib/form-state";
import { LOG_FIELD_MAX } from "@/lib/interview-prep";
import { cn } from "@/lib/utils";
import { type LogField, saveInterviewLog } from "@/server/interviews/actions";

/** Select value for "keep the status": Radix doesn't allow an empty one. */
const KEEP = "keep";

/**
 * Post-interview log (screen 16). Saving goes back to the prep screen,
 * which shows the interview as done or cancelled.
 */
export function InterviewLogForm({
  interviewId,
  status,
  canMarkDone,
  applicationStatus,
  log,
}: {
  interviewId: string;
  status: "scheduled" | "done" | "cancelled";
  /** False while the interview is still ahead: only "cancelled" is possible. */
  canMarkDone: boolean;
  applicationStatus: ApplicationStatus;
  log: {
    questions: string | null;
    answers: string | null;
    improvements: string | null;
  };
}) {
  const t = useTranslations("interviews.log");
  const tStatus = useTranslations("enums.applicationStatus");
  const errorText = useErrorText("interviews.errors");
  const router = useRouter();
  const prepHref = `/interviews/${interviewId}/prep`;

  const [result, setResult] = useState<"done" | "cancelled">(
    status === "cancelled" || !canMarkDone ? "cancelled" : "done",
  );
  const [state, formAction, pending] = useActionState(
    async (prev: FormState<LogField>, formData: FormData) => {
      const saved = await saveInterviewLog(interviewId, prev, formData);
      if (saved.status === "success") router.push(prepHref);
      return saved;
    },
    IDLE as FormState<LogField>,
  );
  const error = state.status === "error" ? state : undefined;
  const fieldError = (name: LogField) => errorText(error?.fieldErrors?.[name]);
  // React resets the form after an action: keep what was typed on errors.
  const value = (name: LogField, saved: string | null) =>
    error?.values?.[name] ?? saved ?? "";

  const options = [
    { value: "done" as const, label: t("resultDone"), icon: Check },
    { value: "cancelled" as const, label: t("resultCancelled"), icon: Ban },
  ];

  return (
    <form
      // Not `action`: React would reset the select after a failed submit.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        if (formData.get("applicationStatus") === KEEP) {
          formData.set("applicationStatus", "");
        }
        if (!formData.has("thankYou")) formData.set("thankYou", "");
        startTransition(() => formAction(formData));
      }}
      className="grid gap-5 p-4"
      autoComplete="off"
      noValidate
    >
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      <FormMessage message={errorText(error?.error)} />

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">{t("result")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((option) => {
            const disabled = option.value === "done" && !canMarkDone;
            return (
              <label
                key={option.value}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  result === option.value
                    ? "border-primary bg-primary/5 font-medium"
                    : "hover:bg-foreground/[0.03]",
                  disabled && "cursor-not-allowed opacity-50",
                )}
              >
                <input
                  type="radio"
                  name="status"
                  value={option.value}
                  checked={result === option.value}
                  disabled={disabled}
                  onChange={() => setResult(option.value)}
                  className="sr-only"
                />
                <option.icon className="size-4" aria-hidden />
                {option.label}
              </label>
            );
          })}
        </div>
        {fieldError("status") && (
          <p className="text-sm text-destructive">{fieldError("status")}</p>
        )}
        {!canMarkDone && (
          <p className="text-xs text-muted-foreground">{errorText("notYet")}</p>
        )}
      </fieldset>

      {/* Hidden, not removed, when cancelled: what was written is kept. */}
      <div className={cn("grid gap-5", result !== "done" && "hidden")}>
        <FormTextarea
          name="questions"
          label={t("questions")}
          placeholder={t("questionsPlaceholder")}
          defaultValue={value("questions", log.questions)}
          maxLength={LOG_FIELD_MAX}
          rows={4}
          error={fieldError("questions")}
        />
        <FormTextarea
          name="answers"
          label={t("answers")}
          placeholder={t("answersPlaceholder")}
          defaultValue={value("answers", log.answers)}
          maxLength={LOG_FIELD_MAX}
          rows={4}
          error={fieldError("answers")}
        />
        <FormTextarea
          name="improvements"
          label={t("improvements")}
          placeholder={t("improvementsPlaceholder")}
          defaultValue={value("improvements", log.improvements)}
          maxLength={LOG_FIELD_MAX}
          rows={3}
          error={fieldError("improvements")}
        />
      </div>

      <div className="grid items-end gap-4 sm:grid-cols-2">
        <FieldShell
          name="applicationStatus"
          label={t("applicationStatus")}
          error={fieldError("applicationStatus")}
        >
          {(control) => (
            <Select name="applicationStatus" defaultValue={KEEP}>
              <SelectTrigger
                id={control.id}
                aria-invalid={control["aria-invalid"]}
                aria-describedby={control["aria-describedby"]}
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              {/* Always below the field, never flipped up: when there's little
                  room, the list gets shorter and scrolls. */}
              <SelectContent
                {...MENU}
                side="bottom"
                avoidCollisions={false}
                // The room left below the field, not MENU's fixed cap.
                className="max-h-(--radix-select-content-available-height)"
              >
                <SelectItem value={KEEP}>
                  {t("keepStatus", { status: tStatus(applicationStatus) })}
                </SelectItem>
                {PIPELINE_FUNNEL.filter(
                  (option) => option !== applicationStatus,
                ).map((option) => (
                  <SelectItem key={option} value={option}>
                    {tStatus(option)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FieldShell>
        {result === "done" && (
          <label className="flex items-start gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              name="thankYou"
              value="on"
              className="mt-0.5 size-4 shrink-0 accent-primary"
            />
            {t("thankYou")}
          </label>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button asChild type="button" variant="outline" className="surface">
          <Link href={prepHref}>{t("cancel")}</Link>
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
