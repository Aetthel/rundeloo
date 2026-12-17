"use client";

import { KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { SettingsRow } from "@/components/settings/settings-section";
import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { IDLE, type FormState } from "@/lib/form-state";
import { PASSWORD_MAX_LENGTH } from "@/lib/validations/auth";
import { changePassword } from "@/server/account/actions";

export function ChangePassword() {
  const t = useTranslations("settings.account");
  const [changed, setChanged] = useState(false);

  return (
    <SettingsRow
      icon={KeyRound}
      title={t("password")}
      detail={
        <>
          {/* Dots, as in a password field: there is nothing to show. */}
          {!changed && <span aria-hidden>••••••••</span>}
          <span role="status" className="text-status-offer">
            {changed && t("passwordChanged")}
          </span>
        </>
      }
    >
      <FormDialog
        size="compact"
        title={t("changePassword")}
        trigger={
          <Button variant="outline" className="pointer-coarse:h-11">
            {t("changePassword")}
          </Button>
        }
      >
        {(close) => (
          <PasswordForm
            onCancel={close}
            onChanged={() => {
              setChanged(true);
              close();
            }}
          />
        )}
      </FormDialog>
    </SettingsRow>
  );
}

function PasswordForm({
  onCancel,
  onChanged,
}: {
  onCancel: () => void;
  onChanged: () => void;
}) {
  const t = useTranslations("settings.account");
  const tCommon = useTranslations("common");
  const tFields = useTranslations("auth.fields");
  const errorText = useErrorText();
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await changePassword(prev, formData);
      if (result.status === "success") onChanged();
      return result;
    },
    IDLE,
  );
  const error = state.status === "error" ? state : undefined;
  const field = (name: string) => ({
    name,
    type: "password",
    required: true,
    maxLength: PASSWORD_MAX_LENGTH,
    error: errorText(error?.fieldErrors?.[name]),
  });

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage message={errorText(error?.error)} />
      <FormField
        {...field("currentPassword")}
        label={t("currentPassword")}
        autoComplete="current-password"
      />
      <FormField
        {...field("password")}
        label={tFields("newPassword")}
        hint={t("passwordHint")}
        autoComplete="new-password"
      />
      <FormField
        {...field("confirmPassword")}
        label={tFields("confirmPassword")}
        autoComplete="new-password"
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {tCommon("cancel")}
        </Button>
        <div>
          <SubmitButton
            pending={pending}
            label={t("changePassword")}
            pendingLabel={t("passwordPending")}
          />
        </div>
      </div>
    </form>
  );
}
