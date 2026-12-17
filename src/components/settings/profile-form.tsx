"use client";

import { useTranslations } from "next-intl";
import { startTransition, useActionState, useState } from "react";

import { FieldShell, FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { IDLE, type FormState } from "@/lib/form-state";
import { SEARCH_TYPES, SENIORITIES } from "@/lib/validations/account";
import { saveProfile } from "@/server/account/actions";
import type { ProfileSettings } from "@/server/account/queries";

// Radix Select can't hold an empty value; the schema expects "".
const NOT_SET = "none";

export function ProfileForm({ profile }: { profile: ProfileSettings }) {
  const t = useTranslations("settings");
  const tEnums = useTranslations("enums");
  const tFields = useTranslations("auth.fields");
  const errorText = useErrorText();
  // "Saved" goes away as soon as the user edits again.
  const [edited, setEdited] = useState(false);
  const [state, formAction, pending] = useActionState(
    (prev: FormState, formData: FormData) => {
      for (const name of ["seniority", "searchType"]) {
        if (formData.get(name) === NOT_SET) formData.set(name, "");
      }
      return saveProfile(prev, formData);
    },
    IDLE,
  );
  const error = state.status === "error" ? state : undefined;
  const fieldError = (name: string) => errorText(error?.fieldErrors?.[name]);

  const choice = (
    name: "seniority" | "searchType",
    options: { value: string; label: string }[],
  ) => (
    <FieldShell
      name={name}
      label={t(`profile.${name}`)}
      error={fieldError(name)}
    >
      {({ id, name: fieldName, ...aria }) => (
        <Select
          name={fieldName}
          defaultValue={profile[name] ?? NOT_SET}
          onValueChange={() => setEdited(true)}
        >
          <SelectTrigger
            id={id}
            className="w-full pointer-coarse:data-[size=default]:h-11"
            {...aria}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={NOT_SET}>{t("profile.notSet")}</SelectItem>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </FieldShell>
  );

  return (
    <form
      // Not `action`: React would reset the selects after submitting.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setEdited(false);
        startTransition(() => formAction(formData));
      }}
      onInput={() => setEdited(true)}
      className="grid gap-4"
      noValidate
    >
      <FormMessage message={errorText(error?.error)} />
      <FormField
        name="fullName"
        label={tFields("fullName")}
        autoComplete="name"
        required
        maxLength={100}
        className="pointer-coarse:h-11"
        defaultValue={profile.fullName}
        error={fieldError("fullName")}
      />
      <FormField
        name="targetRole"
        label={t("profile.targetRole")}
        placeholder={t("profile.targetRolePlaceholder")}
        autoComplete="off"
        maxLength={80}
        className="pointer-coarse:h-11"
        defaultValue={profile.targetRole}
        error={fieldError("targetRole")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {choice(
          "seniority",
          SENIORITIES.map((value) => ({
            value,
            label: tEnums(`seniorityLevel.${value}`),
          })),
        )}
        {choice(
          "searchType",
          SEARCH_TYPES.map((value) => ({
            value,
            label: tEnums(`searchType.${value}`),
          })),
        )}
      </div>
      <FormField
        name="targetLocation"
        label={t("profile.targetLocation")}
        placeholder={t("profile.targetLocationPlaceholder")}
        autoComplete="off"
        maxLength={120}
        className="pointer-coarse:h-11"
        defaultValue={profile.targetLocation}
        error={fieldError("targetLocation")}
      />
      <div className="flex items-center justify-end gap-3">
        <p role="status" className="text-sm text-status-offer">
          {state.status === "success" && !edited && !pending && t("saved")}
        </p>
        <div>
          <SubmitButton
            pending={pending}
            label={t("profile.submit")}
            pendingLabel={t("profile.pending")}
          />
        </div>
      </div>
    </form>
  );
}
