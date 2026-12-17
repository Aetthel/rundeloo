"use client";

import { KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState } from "react";

import { SettingsRow } from "@/components/settings/settings-row";
import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { useFocusInvalid } from "@/hooks/use-focus-invalid";
import { IDLE, type FormState } from "@/lib/form-state";
import { PASSWORD_MAX_LENGTH } from "@/lib/validations/auth";
import { changePassword } from "@/server/account/actions";

export function ChangePassword() {
  const t = useTranslations("settings.account");
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);

  return (
    <SettingsRow
      icon={KeyRound}
      title={t("password")}
      detail={
        <>
          {/* Dots, as in a password field: there is nothing to show. */}
          {!changed && <span aria-hidden>••••••••</span>}
          {/* aria-live: the closing popup still hides the page from screen
              readers, except for regions marked like this. */}
          <span role="status" aria-live="polite" className="text-status-offer">
            {changed && t("passwordChanged")}
          </span>
        </>
      }
    >
      <FormDialog
        size="compact"
        open={open}
        onOpenChange={(next) => {
          if (next) setChanged(false);
          setOpen(next);
        }}
        title={t("changePassword")}
        trigger={
          <Button variant="outline" className="pointer-coarse:h-11">
            {t("changePassword")}
          </Button>
        }
      >
        {(close, lock) => (
          <PasswordForm
            onCancel={close}
            lock={lock}
            onChanged={() => {
              setChanged(true);
              setOpen(false);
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
  lock,
}: {
  onCancel: () => void;
  lock: (locked: boolean) => void;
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
  useEffect(() => lock(pending), [lock, pending]);
  const form = useRef<HTMLFormElement>(null);
  useFocusInvalid(form, state);
  const error = state.status === "error" ? state : undefined;
  const field = (name: string) => ({
    name,
    type: "password",
    className: "pointer-coarse:h-11",
    required: true,
    maxLength: PASSWORD_MAX_LENGTH,
    error: errorText(error?.fieldErrors?.[name]),
  });

  return (
    <form ref={form} action={formAction} className="grid gap-4" noValidate>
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
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          aria-disabled={pending || undefined}
          onClick={onCancel}
        >
          {tCommon("cancel")}
        </Button>
        <div>
          <SubmitButton
            className="pointer-coarse:h-11"
            pending={pending}
            label={t("changePassword")}
            pendingLabel={t("passwordPending")}
          />
        </div>
      </div>
    </form>
  );
}
