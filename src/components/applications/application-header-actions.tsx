"use client";

import { ExternalLink, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import {
  ApplicationForm,
  type CompanyOption,
} from "@/components/applications/application-form";
import { DOT_CLASS, MENU } from "@/components/applications/shared";
import { ConfirmDelete } from "@/components/shared/confirm-delete";
import { FormDialog } from "@/components/shared/form-dialog";
import { isLinkedinUrl, LinkedinIcon } from "@/components/shared/linkedin-icon";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type ApplicationStatus, PIPELINE_FUNNEL } from "@/lib/constants";
import { toIsoDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  deleteApplication,
  moveApplication,
} from "@/server/applications/actions";
import type { ApplicationCard } from "@/server/applications/queries";

/**
 * Header of the application detail: status selector, Edit and a menu with
 * the posting link and Delete. Changes refresh the page from the server.
 */
export function ApplicationHeaderActions({
  card,
  companies,
}: {
  card: ApplicationCard;
  companies: CompanyOption[];
}) {
  const t = useTranslations("applications");
  const tStatus = useTranslations("enums.applicationStatus");
  const errorText = useErrorText("applications.errors");
  const router = useRouter();
  const [status, setStatus] = useState(card.status);
  // Follows the server when the status changes elsewhere on the page.
  const [serverStatus, setServerStatus] = useState(card.status);
  if (card.status !== serverStatus) {
    setServerStatus(card.status);
    setStatus(card.status);
  }
  const [statusError, setStatusError] = useState<string>();
  const [, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Focus goes back to the menu button if the user cancels the delete.
  const menuRef = useRef<HTMLButtonElement>(null);

  const changeStatus = (next: ApplicationStatus) => {
    const previous = status;
    setStatus(next);
    setStatusError(undefined);
    startTransition(async () => {
      const result = await moveApplication(card.id, next, toIsoDay(new Date()));
      if (result.ok) router.refresh();
      else {
        setStatus(previous);
        setStatusError(errorText(result.error));
      }
    });
  };

  return (
    <div className="grid justify-items-end gap-1">
      <div className="flex items-center gap-2">
        <Select
          value={status}
          onValueChange={(value) => changeStatus(value as ApplicationStatus)}
        >
          <SelectTrigger
            size="sm"
            className="w-44 surface"
            aria-label={t("detail.statusLabel")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent {...MENU}>
            {PIPELINE_FUNNEL.map((value) => (
              <SelectItem key={value} value={value}>
                <span
                  className={cn("size-2 rounded-full", DOT_CLASS[value])}
                  aria-hidden
                />
                {tStatus(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <FormDialog
          size="wide"
          title={t("form.editTitle")}
          trigger={
            <Button variant="outline" size="sm" className="surface">
              <Pencil aria-hidden />
              {t("detail.edit")}
            </Button>
          }
        >
          {(close) => (
            <ApplicationForm
              card={{ ...card, status }}
              companies={companies}
              onCancel={close}
              onSaved={() => {
                close();
                router.refresh();
              }}
            />
          )}
        </FormDialog>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuRef}
              variant="outline"
              size="icon-sm"
              className="surface"
              aria-label={t("detail.moreActions")}
            >
              <MoreHorizontal aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {card.jobUrl && (
              <>
                <DropdownMenuItem asChild>
                  <a
                    href={card.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {isLinkedinUrl(card.jobUrl) ? (
                      <LinkedinIcon className="size-4" />
                    ) : (
                      <ExternalLink aria-hidden />
                    )}
                    {t("detail.viewJob")}
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setConfirmOpen(true)}
            >
              <Trash2 aria-hidden />
              {t("delete.confirm")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {statusError && (
        <p role="alert" className="text-xs text-destructive">
          {statusError}
        </p>
      )}

      <ConfirmDelete
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        returnFocusTo={menuRef}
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
          router.push("/applications");
        }}
      />
    </div>
  );
}
