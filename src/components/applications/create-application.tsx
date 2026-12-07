"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useRef,
  useState,
} from "react";

import {
  ApplicationForm,
  type CompanyOption,
} from "@/components/applications/application-form";
import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import type { ApplicationStatus } from "@/lib/constants";
import type { ApplicationInput } from "@/lib/validations/application";

type CreateContext = {
  /** Status the new application starts with, or null while closed. */
  status: ApplicationStatus | null;
  /** `from` is the button pressed: focus goes back to it on close. */
  open: (status: ApplicationStatus, from: HTMLElement) => void;
  close: () => void;
  opener: RefObject<HTMLElement | null>;
};

const Context = createContext<CreateContext | null>(null);

/**
 * Lets the page header and every board column open the same popup, which the
 * view renders because it owns the list of applications.
 */
export function CreateApplicationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [status, setStatus] = useState<ApplicationStatus | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Context
      value={{
        status,
        open: (next, from) => {
          opener.current = from;
          setStatus(next);
        },
        close: () => setStatus(null),
        opener,
      }}
    >
      {children}
    </Context>
  );
}

export function useCreateApplication() {
  const value = use(Context);
  if (!value) throw new Error("CreateApplicationProvider is missing");
  return value;
}

/** Main "Add application" button. */
export function CreateApplicationButton() {
  const t = useTranslations("applications.form");
  const { open } = useCreateApplication();

  return (
    <Button onClick={(event) => open("saved", event.currentTarget)}>
      <Plus aria-hidden />
      {t("create")}
    </Button>
  );
}

export function CreateApplicationDialog({
  companies,
  onCreated,
}: {
  companies: CompanyOption[];
  onCreated: (id: string, saved: ApplicationInput) => void;
}) {
  const t = useTranslations("applications.form");
  const { status, close, opener } = useCreateApplication();

  return (
    <FormDialog
      open={status !== null}
      onOpenChange={(next) => !next && close()}
      returnFocusTo={opener}
      size="wide"
      title={t("createTitle")}
    >
      {() => (
        <ApplicationForm
          initialStatus={status ?? "saved"}
          companies={companies}
          onCancel={close}
          onSaved={(id, saved) => {
            onCreated(id, saved);
            close();
          }}
        />
      )}
    </FormDialog>
  );
}
