import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type ShellProps = {
  name: string;
  label: string;
  icon?: LucideIcon;
  hint?: string;
  error?: string;
  labelAction?: ReactNode;
  required?: boolean;
};

type ControlProps = {
  id: string;
  name: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

/** Label, hint and error around any control, wired with aria-describedby for screen readers. */
export function FieldShell({
  name,
  label,
  icon: Icon,
  hint,
  error,
  labelAction,
  required,
  children,
}: ShellProps & { children: (control: ControlProps) => ReactNode }) {
  const id = `field-${name}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <Field data-invalid={error ? true : undefined}>
      <div className="flex items-center">
        <FieldLabel htmlFor={id} className="gap-1">
          {Icon && (
            <Icon
              className="mr-0.5 size-3.5 text-muted-foreground"
              aria-hidden
            />
          )}
          {label}
          {/* Popups only: in the auth screens every field is required. The
              control itself tells screen readers. */}
          {required && (
            <span
              className="hidden text-destructive in-data-[slot=dialog-content]:inline"
              aria-hidden
            >
              *
            </span>
          )}
        </FieldLabel>
        {labelAction && <div className="ml-auto">{labelAction}</div>}
      </div>
      {children({
        id,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby":
          [errorId, hintId].filter(Boolean).join(" ") || undefined,
      })}
      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : (
        hint && <FieldDescription id={hintId}>{hint}</FieldDescription>
      )}
    </Field>
  );
}

/** Labelled input. */
export function FormField({
  name,
  label,
  icon,
  hint,
  error,
  labelAction,
  required,
  ...inputProps
}: ShellProps & Omit<ComponentProps<"input">, "name">) {
  return (
    <FieldShell {...{ name, label, icon, hint, error, labelAction, required }}>
      {(control) => <Input {...control} required={required} {...inputProps} />}
    </FieldShell>
  );
}

/** Labelled multi-line text. */
export function FormTextarea({
  name,
  label,
  hint,
  error,
  required,
  ...textareaProps
}: ShellProps & Omit<ComponentProps<"textarea">, "name">) {
  return (
    <FieldShell {...{ name, label, hint, error, required }}>
      {(control) => (
        <Textarea {...control} required={required} {...textareaProps} />
      )}
    </FieldShell>
  );
}
