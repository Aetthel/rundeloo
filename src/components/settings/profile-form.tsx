"use client";

import {
  Briefcase,
  Check,
  Compass,
  type LucideIcon,
  MapPin,
  Signal,
  User,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { startTransition, useActionState, useRef, useState } from "react";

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
import { useFocusInvalid } from "@/hooks/use-focus-invalid";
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
  const form = useRef<HTMLFormElement>(null);
  useFocusInvalid(form, state);
  const error = state.status === "error" ? state : undefined;
  const fieldError = (name: string) => errorText(error?.fieldErrors?.[name]);

  const choice = (
    name: "seniority" | "searchType",
    icon: LucideIcon,
    options: { value: string; label: string }[],
  ) => (
    <FieldShell
      name={name}
      icon={icon}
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
      ref={form}
      // Not `action`: React would reset the selects after submitting.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setEdited(false);
        startTransition(() => formAction(formData));
      }}
      onInput={() => setEdited(true)}
      className="grid items-start gap-x-4 gap-y-3 sm:grid-cols-2"
      noValidate
    >
      <div className="empty:hidden sm:col-span-2">
        <FormMessage message={errorText(error?.error)} />
      </div>
      <FormField
        name="fullName"
        icon={User}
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
        icon={Briefcase}
        label={t("profile.targetRole")}
        placeholder={t("profile.targetRolePlaceholder")}
        autoComplete="off"
        maxLength={80}
        className="pointer-coarse:h-11"
        defaultValue={profile.targetRole}
        error={fieldError("targetRole")}
      />
      {choice(
        "seniority",
        Signal,
        SENIORITIES.map((value) => ({
          value,
          label: tEnums(`seniorityLevel.${value}`),
        })),
      )}
      {choice(
        "searchType",
        Compass,
        SEARCH_TYPES.map((value) => ({
          value,
          label: tEnums(`searchType.${value}`),
        })),
      )}
      <FormField
        name="targetLocation"
        icon={MapPin}
        label={t("profile.targetLocation")}
        placeholder={t("profile.targetLocationPlaceholder")}
        autoComplete="off"
        maxLength={120}
        className="pointer-coarse:h-11"
        defaultValue={profile.targetLocation}
        error={fieldError("targetLocation")}
      />
      {/* Level with the input next to it, below its label. */}
      <div className="flex items-center justify-end gap-3 sm:pt-7">
        <p role="status" className="text-sm text-status-offer">
          {state.status === "success" && !edited && !pending && (
            <span className="flex items-center gap-1.5">
              <Check className="size-4" aria-hidden />
              {t("saved")}
            </span>
          )}
        </p>
        <div>
          <SubmitButton
            className="pointer-coarse:h-11"
            pending={pending}
            label={t("profile.submit")}
            pendingLabel={t("profile.pending")}
          />
        </div>
      </div>
    </form>
  );
}
