"use client";

import { Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useRef } from "react";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { useFocusInvalid } from "@/hooks/use-focus-invalid";
import { isLocale } from "@/i18n/config";
import { IDLE } from "@/lib/form-state";
import { DELETE_WORDS } from "@/lib/validations/account";
import { PASSWORD_MAX_LENGTH } from "@/lib/validations/auth";
import { deleteAccount } from "@/server/account/actions";

/** Asks for a typed word and the password: nothing here can be undone. */
export function DeleteAccount() {
  const t = useTranslations("settings.delete");

  return (
    <FormDialog
      size="compact"
      title={t("title")}
      description={t("dialogBody")}
      trigger={
        <Button variant="outline" className="pointer-coarse:h-11">
          <Trash2 className="text-destructive" aria-hidden />
          {t("action")}
        </Button>
      }
    >
      {(close, lock) => <DeleteForm onCancel={close} lock={lock} />}
    </FormDialog>
  );
}

function DeleteForm({
  onCancel,
  lock,
}: {
  onCancel: () => void;
  lock: (locked: boolean) => void;
}) {
  const t = useTranslations("settings.delete");
  const tCommon = useTranslations("common");
  const tAccount = useTranslations("settings.account");
  const errorText = useErrorText();
  const locale = useLocale();
  const word = DELETE_WORDS[isLocale(locale) ? locale : "en"];
  // On success the action leaves for the login page.
  const [state, formAction, pending] = useActionState(deleteAccount, IDLE);
  // Closing meanwhile would look like a way to stop it, and it isn't.
  useEffect(() => lock(pending), [lock, pending]);
  const form = useRef<HTMLFormElement>(null);
  useFocusInvalid(form, state);
  const error = state.status === "error" ? state : undefined;

  return (
    <form ref={form} action={formAction} className="grid gap-4" noValidate>
      <FormMessage message={errorText(error?.error)} />
      <FormField
        name="confirmation"
        className="pointer-coarse:h-11"
        label={t("word", { word })}
        required
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        defaultValue={error?.values?.confirmation}
        error={errorText(error?.fieldErrors?.confirmation)}
      />
      <FormField
        name="currentPassword"
        className="pointer-coarse:h-11"
        type="password"
        label={tAccount("currentPassword")}
        required
        autoComplete="current-password"
        maxLength={PASSWORD_MAX_LENGTH}
        error={errorText(error?.fieldErrors?.currentPassword)}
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
            variant="destructive"
            className="pointer-coarse:h-11"
            pending={pending}
            label={t("submit")}
            pendingLabel={t("pending")}
          />
        </div>
      </div>
    </form>
  );
}
