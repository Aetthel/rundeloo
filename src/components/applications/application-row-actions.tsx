"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";

import {
  ApplicationForm,
  type CompanyOption,
} from "@/components/applications/application-form";
import { ConfirmDelete } from "@/components/shared/confirm-delete";
import { FormDialog } from "@/components/shared/form-dialog";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ApplicationInput } from "@/lib/validations/application";
import { deleteApplication } from "@/server/applications/actions";
import type { ApplicationCard } from "@/server/applications/queries";

/**
 * Pencil and trash buttons at the end of a table row. The pencil opens a
 * popup with every field the table shows; the trash asks before deleting.
 */
export function ApplicationRowActions({
  card,
  companies,
  onSaved,
  onDeleted,
}: {
  card: ApplicationCard;
  companies: CompanyOption[];
  onSaved: (id: string, saved: ApplicationInput) => void;
  onDeleted: (id: string) => void;
}) {
  const t = useTranslations("applications");
  const errorText = useErrorText("applications.errors");
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Focus goes back to the trash button if the user cancels.
  const deleteRef = useRef<HTMLButtonElement>(null);

  return (
    // Above the stretched link, so the buttons don't open the application.
    <div className="relative z-10 flex items-center justify-end gap-0.5">
      <FormDialog
        wide
        title={t("form.editTitle")}
        trigger={
          <IconButton label={t("form.edit", { role: card.roleTitle })}>
            <Pencil aria-hidden />
          </IconButton>
        }
      >
        {(close) => (
          <ApplicationForm
            card={card}
            companies={companies}
            onCancel={close}
            onSaved={(id, saved) => {
              onSaved(id, saved);
              close();
            }}
          />
        )}
      </FormDialog>

      {/* Destructive but never immediate: it only opens the confirmation popup. */}
      <IconButton
        ref={deleteRef}
        label={t("delete.button", { role: card.roleTitle })}
        className="hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setConfirmOpen(true)}
      >
        <Trash2 aria-hidden />
      </IconButton>
      <ConfirmDelete
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        returnFocusTo={deleteRef}
        title={t("delete.title", {
          role: card.roleTitle,
          company: card.company.name,
        })}
        description={t("delete.body")}
        confirmLabel={t("delete.confirm")}
        pendingLabel={t("delete.deleting")}
        cancelLabel={t("delete.cancel")}
        onConfirm={async () => {
          const result = await deleteApplication(card.id);
          if (result.status === "error") return errorText(result.error);
          onDeleted(card.id);
        }}
      />
    </div>
  );
}

function IconButton({
  label,
  className,
  children,
  ...props
}: {
  label: string;
  children: ReactNode;
} & React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      className={cn(
        "text-muted-foreground hover:bg-foreground/10 hover:text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </Button>
  );
}
