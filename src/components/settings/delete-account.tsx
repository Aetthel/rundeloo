"use client";

import { Trash2, UserX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";

import { SettingsRow } from "@/components/settings/settings-section";
import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { isLocale } from "@/i18n/config";
import { IDLE } from "@/lib/form-state";
import { DELETE_WORDS } from "@/lib/validations/account";
import { PASSWORD_MAX_LENGTH } from "@/lib/validations/auth";
import { deleteAccount } from "@/server/account/actions";

/** Asks for a typed word and the password: nothing here can be undone. */
export function DeleteAccount() {
  const t = useTranslations("settings.delete");

  return (
    <SettingsRow icon={UserX} title={<h2>{t("title")}</h2>} detail={t("body")}>
      <FormDialog
        size="compact"
        title={t("title")}
        description={t("dialogBody")}
        trigger={
          <Button variant="destructive" className="pointer-coarse:h-11">
            <Trash2 aria-hidden />
            {t("action")}
          </Button>
        }
      >
        {(close) => <DeleteForm onCancel={close} />}
      </FormDialog>
    </SettingsRow>
  );
}

function DeleteForm({ onCancel }: { onCancel: () => void }) {
  const t = useTranslations("settings.delete");
  const tCommon = useTranslations("common");
  const tAccount = useTranslations("settings.account");
  const errorText = useErrorText();
  const locale = useLocale();
  const word = DELETE_WORDS[isLocale(locale) ? locale : "en"];
  // On success the action leaves for the login page.
  const [state, formAction, pending] = useActionState(deleteAccount, IDLE);
  const error = state.status === "error" ? state : undefined;

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage message={errorText(error?.error)} />
      <FormField
        name="confirmation"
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
        type="password"
        label={tAccount("currentPassword")}
        required
        autoComplete="current-password"
        maxLength={PASSWORD_MAX_LENGTH}
        error={errorText(error?.fieldErrors?.currentPassword)}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {tCommon("cancel")}
        </Button>
        <div>
          <SubmitButton
            variant="destructive"
            pending={pending}
            label={t("submit")}
            pendingLabel={t("pending")}
          />
        </div>
      </div>
    </form>
  );
}
