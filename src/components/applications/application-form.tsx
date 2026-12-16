"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { startTransition, useActionState, useState } from "react";

import { DOT_CLASS, MENU } from "@/components/applications/shared";
import { CompanyLogo } from "@/components/companies/company-logo";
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
import {
  appliedDateAfterMove,
  briefRoleTitle,
  isSentStatus,
  ROLE_TITLE_MAX,
} from "@/lib/applications";
import {
  type ApplicationStatus,
  PIPELINE_FUNNEL,
  type WorkMode,
} from "@/lib/constants";
import { toIsoDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { APPLICATION_FOLDERS } from "@/lib/questions";
import type { ApplicationInput } from "@/lib/validations/application";
import {
  createApplication,
  type SaveApplicationState,
  updateApplication,
} from "@/server/applications/actions";
import type { ApplicationCard } from "@/server/applications/queries";

const WORK_MODES: readonly WorkMode[] = ["remote", "hybrid", "onsite"];
const IDLE: SaveApplicationState = { status: "idle" };

export type CompanyOption = ApplicationCard["company"];

/** Create or edit form of an application (M1), inside a popup. */
export function ApplicationForm({
  card,
  initialStatus = "saved",
  companies,
  onCancel,
  onSaved,
}: {
  card?: ApplicationCard;
  /** Status preselected for a new application. */
  initialStatus?: ApplicationStatus;
  companies: CompanyOption[];
  onCancel: () => void;
  onSaved: (id: string, saved: ApplicationInput) => void;
}) {
  const t = useTranslations("applications.form");
  const tStatus = useTranslations("enums.applicationStatus");
  const tMode = useTranslations("enums.workMode");
  const tFolder = useTranslations("enums.questionFolder");
  const errorText = useErrorText("applications.errors");
  const [state, formAction, pending] = useActionState(
    async (prev: SaveApplicationState, formData: FormData) => {
      const result = card
        ? await updateApplication(card.id, prev, formData)
        : await createApplication(prev, formData);
      if (result.status === "success") onSaved(result.id, result.saved);
      return result;
    },
    IDLE,
  );

  const [status, setStatus] = useState(card?.status ?? initialStatus);
  const [appliedAt, setAppliedAt] = useState(
    card
      ? (card.appliedAt?.slice(0, 10) ?? "")
      : (appliedDateAfterMove(initialStatus, null, toIsoDay(new Date())) ?? ""),
  );
  const [deadline, setDeadline] = useState(card?.deadline ?? "");
  // A status that means "sent" fills today's date; the user can change it.
  const changeStatus = (next: ApplicationStatus) => {
    setStatus(next);
    setAppliedAt(
      appliedDateAfterMove(next, appliedAt || null, toIsoDay(new Date())) ?? "",
    );
  };
  // Counts what gets saved, so red always means the form will refuse it.
  const [role, setRole] = useState(card?.roleTitle ?? "");
  const roleLength = briefRoleTitle(role).length;
  const roleTooLong = roleLength > ROLE_TITLE_MAX;

  const error = state.status === "error" ? state : undefined;
  // After a failed submit, show what was typed; otherwise the saved values.
  const value = (name: string, saved: string | null | undefined) =>
    error?.values?.[name] ?? saved ?? "";
  const fieldError = (name: string) => errorText(error?.fieldErrors?.[name]);

  return (
    <form
      // Not `action`: React would reset the form after a failed submit and the
      // selects would lose what the user chose.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="grid gap-4"
      autoComplete="off"
      noValidate
    >
      <FormMessage message={errorText(error?.error)} />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField
          name="roleTitle"
          label={t("role")}
          labelAction={
            <span
              className={cn(
                "font-mono text-xs text-muted-foreground",
                roleTooLong && "font-medium text-destructive",
              )}
            >
              <span aria-hidden>
                {roleLength}/{ROLE_TITLE_MAX}
              </span>
              {/* Always mounted, so going over the limit is announced. */}
              <span role="status" className="sr-only">
                {roleTooLong &&
                  t("roleTooLong", { count: roleLength, max: ROLE_TITLE_MAX })}
              </span>
            </span>
          }
          onChange={(event) => setRole(event.target.value)}
          placeholder={t("rolePlaceholder")}
          required
          maxLength={80}
          defaultValue={value("roleTitle", card?.roleTitle)}
          error={fieldError("roleTitle")}
        />
        <FieldShell
          name="companyId"
          required
          label={t("company")}
          error={fieldError("companyId")}
          labelAction={
            !card && (
              <Link
                href="/companies"
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {t("newCompany")}
              </Link>
            )
          }
        >
          {(control) => (
            <Select
              name="companyId"
              required
              defaultValue={value("companyId", card?.company.id)}
            >
              <SelectTrigger
                id={control.id}
                aria-invalid={control["aria-invalid"]}
                aria-describedby={control["aria-describedby"]}
                className="w-full"
              >
                <SelectValue placeholder={t("companyPlaceholder")} />
              </SelectTrigger>
              <SelectContent {...MENU}>
                {companies.map((company) => (
                  <SelectItem
                    key={company.id}
                    value={company.id}
                    textValue={company.name}
                  >
                    <CompanyLogo
                      name={company.name}
                      logo={company.logo}
                      size="xs"
                    />
                    <span className="truncate">{company.name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FieldShell>
        <FieldShell name="status" label={t("status")} required>
          {(control) => (
            <Select
              name="status"
              value={status}
              onValueChange={(next) => changeStatus(next as ApplicationStatus)}
            >
              <SelectTrigger id={control.id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent {...MENU}>
                {PIPELINE_FUNNEL.map((option) => (
                  <SelectItem key={option} value={option}>
                    <span
                      className={cn("size-2 rounded-full", DOT_CLASS[option])}
                      aria-hidden
                    />
                    {tStatus(option)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FieldShell>
        <FieldShell
          name="workMode"
          required
          label={t("mode")}
          error={fieldError("workMode")}
        >
          {(control) => (
            <Select
              name="workMode"
              required
              defaultValue={value("workMode", card?.workMode)}
            >
              <SelectTrigger
                id={control.id}
                aria-invalid={control["aria-invalid"]}
                aria-describedby={control["aria-describedby"]}
                className="w-full"
              >
                <SelectValue placeholder={t("modePlaceholder")} />
              </SelectTrigger>
              <SelectContent {...MENU}>
                {WORK_MODES.map((mode) => (
                  <SelectItem key={mode} value={mode}>
                    {tMode(mode)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FieldShell>
        <DatePicker
          name="appliedAt"
          // Saved, on hold and rejected may never have been sent.
          required={isSentStatus(status)}
          label={t("applied")}
          value={appliedAt}
          onChange={setAppliedAt}
          error={fieldError("appliedAt")}
        />
        <DatePicker
          name="deadline"
          label={t("deadline")}
          value={deadline}
          onChange={setDeadline}
          error={fieldError("deadline")}
        />
      </div>
      <FormField
        name="jobUrl"
        required
        label={t("jobUrl")}
        placeholder={t("jobUrlPlaceholder")}
        inputMode="url"
        maxLength={500}
        defaultValue={value("jobUrl", card?.jobUrl)}
        error={fieldError("jobUrl")}
      />
      <fieldset className="grid gap-2" aria-describedby="field-folders-hint">
        <legend className="pb-2 text-sm font-medium">{t("topics")}</legend>
        <div className="flex flex-wrap gap-2">
          {APPLICATION_FOLDERS.map((folder) => (
            <label
              key={folder}
              className="flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm text-muted-foreground has-checked:border-foreground has-checked:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring pointer-coarse:py-2.5"
            >
              <input
                type="checkbox"
                name="folders"
                value={folder}
                defaultChecked={card?.folders.includes(folder)}
                className="size-3.5 accent-foreground outline-none"
              />
              {tFolder(folder)}
            </label>
          ))}
        </div>
        <p id="field-folders-hint" className="text-sm text-muted-foreground">
          {t("topicsHint")}
        </p>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <div>
          <SubmitButton
            pending={pending}
            label={card ? t("save") : t("create")}
            pendingLabel={t("saving")}
          />
        </div>
      </div>
    </form>
  );
}
