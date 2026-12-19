"use client";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SubmitButton({
  pending,
  label,
  pendingLabel,
  variant,
  className,
  describedBy,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
  variant?: "default" | "destructive" | "outline";
  className?: string;
  /** Id of the text that explains what the button does, such as payment terms. */
  describedBy?: string;
}) {
  return (
    <Button
      type="submit"
      variant={variant}
      className={cn("w-full aria-disabled:opacity-50", className)}
      // Not `disabled`: the keyboard focus would be lost while it saves.
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
      aria-describedby={describedBy}
      onClick={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      {pending && <Loader2 className="animate-spin" aria-hidden />}
      {pending ? pendingLabel : label}
    </Button>
  );
}
